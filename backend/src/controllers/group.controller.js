import { uploadImage, uploadAudio, handleUploadError } from "../lib/media.js";
import { getGroupRoomId, io, joinUserToGroupRoom, removeUserFromGroupRoom } from "../lib/socket.js";
import Group from "../models/Group.js";
import GroupMessage from "../models/GroupMessage.js";
import GroupRead from "../models/GroupRead.js";
import User from "../models/User.js";

const REPLY_PREVIEW_FIELDS = "text image audio senderId";

// the owner (group.admin) is always an admin; others live in group.admins
const isOwner = (group, userId) => group.admin.equals(userId);
const isGroupAdmin = (group, userId) =>
  isOwner(group, userId) || (group.admins || []).some((id) => id.equals(userId));

// a group must always keep at least one admin. The owner counts as an admin and can
// never be removed or demoted, so this holds - it's checked explicitly as a safety net.
const adminCountAfter = (group, removedUserId) =>
  [group.admin, ...(group.admins || [])]
    .map((id) => id.toString())
    .filter((id, index, all) => all.indexOf(id) === index && id !== String(removedUserId)).length;

const populateGroup = (groupId) =>
  Group.findById(groupId)
    .populate("members", "-password")
    .populate("admin", "-password")
    .populate("admins", "-password");

// create a new group with a name and a set of member ids (the creator becomes the admin
// and is always included as a member)
export const createGroup = async (req, res) => {
  try {
    const { name, memberIds } = req.body;
    const creatorId = req.user._id;

    if (!name || !name.trim()) {
      return res.status(400).json({ message: "Group name is required." });
    }

    if (!Array.isArray(memberIds) || memberIds.length < 2) {
      return res.status(400).json({ message: "Select at least 2 other members to create a group." });
    }

    // de-duplicate and make sure the creator is included exactly once
    const uniqueMemberIds = [...new Set(memberIds.map((id) => id.toString()))].filter(
      (id) => id !== creatorId.toString()
    );

    if (uniqueMemberIds.length < 2) {
      return res.status(400).json({ message: "Select at least 2 other members to create a group." });
    }

    const existingUsers = await User.countDocuments({ _id: { $in: uniqueMemberIds } });
    if (existingUsers !== uniqueMemberIds.length) {
      return res.status(404).json({ message: "One or more selected members were not found." });
    }

    const allMemberIds = [creatorId.toString(), ...uniqueMemberIds];

    const group = await Group.create({
      name: name.trim(),
      members: allMemberIds,
      admin: creatorId,
    });

    const populatedGroup = await populateGroup(group._id);

    // everyone starts "caught up" so the new group doesn't begin with unread history
    await GroupRead.insertMany(
      allMemberIds.map((memberId) => ({ groupId: group._id, userId: memberId, lastReadAt: new Date() }))
    );

    // bring every currently-online member into the group's socket room immediately
    allMemberIds.forEach((memberId) => joinUserToGroupRoom(memberId, group._id));

    // let the other (online) members know they've been added to a new group
    io.to(getGroupRoomId(group._id)).emit("newGroup", populatedGroup);

    res.status(201).json(populatedGroup);
  } catch (error) {
    console.log("Error in createGroup controller:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};

// list all groups the logged-in user belongs to
export const getMyGroups = async (req, res) => {
  try {
    const groups = await Group.find({ members: req.user._id })
      .populate("members", "-password")
      .populate("admin", "-password")
      .populate("admins", "-password")
      .sort({ updatedAt: -1 });

    res.status(200).json(groups);
  } catch (error) {
    console.log("Error in getMyGroups controller:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};

// fetch all messages for a group (only members can view)
export const getGroupMessages = async (req, res) => {
  try {
    const { id: groupId } = req.params;
    const userId = req.user._id;

    const group = await Group.findById(groupId);
    if (!group) return res.status(404).json({ message: "Group not found." });
    if (!group.members.some((memberId) => memberId.equals(userId))) {
      return res.status(403).json({ message: "You are not a member of this group." });
    }

    const messages = await GroupMessage.find({ groupId })
      .populate("senderId", "fullName profilePic")
      .populate({
        path: "replyTo",
        select: REPLY_PREVIEW_FIELDS,
        populate: { path: "senderId", select: "fullName" },
      });

    res.status(200).json(messages);
  } catch (error) {
    console.log("Error in getGroupMessages controller:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};

// send a message (text, image, and/or voice recording) to a group
export const sendGroupMessage = async (req, res) => {
  try {
    const { id: groupId } = req.params;
    const { text, image, audio, replyTo } = req.body;
    const senderId = req.user._id;

    if (!text && !image && !audio) {
      return res.status(400).json({ message: "Text, image or voice message is required." });
    }

    const group = await Group.findById(groupId);
    if (!group) return res.status(404).json({ message: "Group not found." });
    if (!group.members.some((memberId) => memberId.equals(senderId))) {
      return res.status(403).json({ message: "You are not a member of this group." });
    }

    let imageUrl;
    if (image) {
      imageUrl = await uploadImage(image);
    }

    let audioUrl;
    if (audio) {
      audioUrl = await uploadAudio(audio);
    }

    const newMessage = await GroupMessage.create({
      groupId,
      senderId,
      text,
      image: imageUrl,
      audio: audioUrl,
      replyTo: replyTo || null,
    });

    await newMessage.populate("senderId", "fullName profilePic");
    await newMessage.populate({
      path: "replyTo",
      select: REPLY_PREVIEW_FIELDS,
      populate: { path: "senderId", select: "fullName" },
    });

    io.to(getGroupRoomId(groupId)).emit("newGroupMessage", newMessage);

    res.status(201).json(newMessage);
  } catch (error) {
    if (handleUploadError(error, res)) return;
    console.log("Error in sendGroupMessage controller:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};

// toggle an emoji reaction on a group message (one reaction per user per message)
export const reactToGroupMessage = async (req, res) => {
  try {
    const { id: groupId, messageId } = req.params;
    const { emoji } = req.body;
    const userId = req.user._id;

    if (!emoji) return res.status(400).json({ message: "emoji is required." });

    const group = await Group.findById(groupId);
    if (!group) return res.status(404).json({ message: "Group not found." });
    if (!group.members.some((memberId) => memberId.equals(userId))) {
      return res.status(403).json({ message: "You are not a member of this group." });
    }

    const message = await GroupMessage.findById(messageId);
    if (!message || !message.groupId.equals(groupId)) {
      return res.status(404).json({ message: "Message not found." });
    }

    const existingIndex = message.reactions.findIndex((r) => r.userId.equals(userId));
    if (existingIndex !== -1 && message.reactions[existingIndex].emoji === emoji) {
      message.reactions.splice(existingIndex, 1); // toggle off
    } else if (existingIndex !== -1) {
      message.reactions[existingIndex].emoji = emoji; // switch reaction
    } else {
      message.reactions.push({ userId, emoji });
    }

    await message.save();

    const payload = { groupId, messageId, reactions: message.reactions };
    io.to(getGroupRoomId(groupId)).emit("groupMessageReactionUpdated", payload);

    res.status(200).json(payload);
  } catch (error) {
    console.log("Error in reactToGroupMessage controller:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};

// admin-only: add a member to the group
export const addGroupMember = async (req, res) => {
  try {
    const { id: groupId } = req.params;
    const { memberId } = req.body;
    const requesterId = req.user._id;

    if (!memberId) return res.status(400).json({ message: "memberId is required." });

    const group = await Group.findById(groupId);
    if (!group) return res.status(404).json({ message: "Group not found." });
    if (!isGroupAdmin(group, requesterId)) {
      return res.status(403).json({ message: "Only group admins can add members." });
    }

    const memberExists = await User.exists({ _id: memberId });
    if (!memberExists) return res.status(404).json({ message: "User not found." });

    if (group.members.some((id) => id.equals(memberId))) {
      return res.status(400).json({ message: "User is already a member of this group." });
    }

    group.members.push(memberId);
    await group.save();

    // messages from before they joined shouldn't show up as unread for them
    await GroupRead.updateOne(
      { groupId, userId: memberId },
      { $set: { lastReadAt: new Date() } },
      { upsert: true }
    );

    const populatedGroup = await populateGroup(group._id);

    joinUserToGroupRoom(memberId, groupId);
    io.to(getGroupRoomId(groupId)).emit("groupUpdated", populatedGroup);
    // the new member isn't in the group list on their client yet
    io.to(getGroupRoomId(groupId)).emit("newGroup", populatedGroup);

    res.status(200).json(populatedGroup);
  } catch (error) {
    console.log("Error in addGroupMember controller:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};

// admin-only: remove a member from the group.
// - the owner can never be removed
// - only the owner can remove other admins
export const removeGroupMember = async (req, res) => {
  try {
    const { id: groupId, memberId } = req.params;
    const requesterId = req.user._id;

    const group = await Group.findById(groupId);
    if (!group) return res.status(404).json({ message: "Group not found." });
    if (!isGroupAdmin(group, requesterId)) {
      return res.status(403).json({ message: "Only group admins can remove members." });
    }
    if (isOwner(group, memberId)) {
      return res.status(400).json({ message: "The group owner cannot be removed." });
    }
    if (!group.members.some((id) => id.equals(memberId))) {
      return res.status(400).json({ message: "User is not a member of this group." });
    }
    if (isGroupAdmin(group, memberId) && !isOwner(group, requesterId)) {
      return res
        .status(403)
        .json({ message: "Only the group owner can remove another admin." });
    }

    if (isGroupAdmin(group, memberId) && adminCountAfter(group, memberId) < 1) {
      return res.status(400).json({ message: "A group must always have at least one admin." });
    }

    group.members = group.members.filter((id) => !id.equals(memberId));
    group.admins = (group.admins || []).filter((id) => !id.equals(memberId));
    await group.save();
    await GroupRead.deleteOne({ groupId, userId: memberId });

    const populatedGroup = await populateGroup(group._id);

    // notify everyone (including the removed member) before taking them out of the room
    io.to(getGroupRoomId(groupId)).emit("groupUpdated", populatedGroup);
    io.to(getGroupRoomId(groupId)).emit("removedFromGroup", { groupId, memberId });
    removeUserFromGroupRoom(memberId, groupId);

    res.status(200).json(populatedGroup);
  } catch (error) {
    console.log("Error in removeGroupMember controller:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};

// admin-only: promote a member to admin
export const makeGroupAdmin = async (req, res) => {
  try {
    const { id: groupId, memberId } = req.params;
    const requesterId = req.user._id;

    const group = await Group.findById(groupId);
    if (!group) return res.status(404).json({ message: "Group not found." });
    if (!isGroupAdmin(group, requesterId)) {
      return res.status(403).json({ message: "Only group admins can make someone an admin." });
    }
    if (!group.members.some((id) => id.equals(memberId))) {
      return res.status(400).json({ message: "User is not a member of this group." });
    }
    if (isGroupAdmin(group, memberId)) {
      return res.status(400).json({ message: "User is already an admin." });
    }

    group.admins.push(memberId);
    await group.save();

    const populatedGroup = await populateGroup(group._id);
    io.to(getGroupRoomId(groupId)).emit("groupUpdated", populatedGroup);

    res.status(200).json(populatedGroup);
  } catch (error) {
    console.log("Error in makeGroupAdmin controller:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};

// owner-only: demote an admin back to a regular member
export const removeGroupAdmin = async (req, res) => {
  try {
    const { id: groupId, memberId } = req.params;
    const requesterId = req.user._id;

    const group = await Group.findById(groupId);
    if (!group) return res.status(404).json({ message: "Group not found." });
    if (!isOwner(group, requesterId)) {
      return res.status(403).json({ message: "Only the group owner can remove admins." });
    }
    if (isOwner(group, memberId)) {
      return res.status(400).json({ message: "The group owner cannot be demoted." });
    }
    if (!(group.admins || []).some((id) => id.equals(memberId))) {
      return res.status(400).json({ message: "User is not an admin." });
    }

    if (adminCountAfter(group, memberId) < 1) {
      return res.status(400).json({ message: "A group must always have at least one admin." });
    }

    group.admins = group.admins.filter((id) => !id.equals(memberId));
    await group.save();

    const populatedGroup = await populateGroup(group._id);
    io.to(getGroupRoomId(groupId)).emit("groupUpdated", populatedGroup);

    res.status(200).json(populatedGroup);
  } catch (error) {
    console.log("Error in removeGroupAdmin controller:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};

// unread counts per group for the logged-in user: { [groupId]: count }
export const getGroupUnreadCounts = async (req, res) => {
  try {
    const userId = req.user._id;

    const groups = await Group.find({ members: userId }).select("_id");
    const groupIds = groups.map((g) => g._id);

    const reads = await GroupRead.find({ userId, groupId: { $in: groupIds } });
    const lastReadByGroup = new Map(reads.map((r) => [r.groupId.toString(), r.lastReadAt]));

    // groups from before this feature have no marker yet: start them at "now"
    // (nothing unread) so only messages arriving from here on are counted
    const missing = groupIds.filter((id) => !lastReadByGroup.has(id.toString()));
    if (missing.length > 0) {
      const now = new Date();
      await GroupRead.bulkWrite(
        missing.map((groupId) => ({
          updateOne: {
            filter: { groupId, userId },
            update: { $setOnInsert: { lastReadAt: now } },
            upsert: true,
          },
        }))
      );
      missing.forEach((id) => lastReadByGroup.set(id.toString(), now));
    }

    const counts = {};
    await Promise.all(
      groupIds.map(async (groupId) => {
        const count = await GroupMessage.countDocuments({
          groupId,
          senderId: { $ne: userId },
          createdAt: { $gt: lastReadByGroup.get(groupId.toString()) },
        });
        if (count > 0) counts[groupId.toString()] = count;
      })
    );

    res.status(200).json(counts);
  } catch (error) {
    console.log("Error in getGroupUnreadCounts controller:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};

// mark a group as read up to now for the logged-in user
export const markGroupRead = async (req, res) => {
  try {
    const { id: groupId } = req.params;
    const userId = req.user._id;

    const group = await Group.findById(groupId).select("members");
    if (!group) return res.status(404).json({ message: "Group not found." });
    if (!group.members.some((memberId) => memberId.equals(userId))) {
      return res.status(403).json({ message: "You are not a member of this group." });
    }

    await GroupRead.updateOne(
      { groupId, userId },
      { $set: { lastReadAt: new Date() } },
      { upsert: true }
    );

    res.status(200).json({ success: true });
  } catch (error) {
    console.log("Error in markGroupRead controller:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};

// admin-only: permanently delete the group, all its messages and read markers.
// Only an admin (the owner or a promoted admin) can do it, so a group can never
// be deleted - or left behind - without an admin being responsible for it.
export const deleteGroup = async (req, res) => {
  try {
    const { id: groupId } = req.params;
    const requesterId = req.user._id;

    const group = await Group.findById(groupId);
    if (!group) return res.status(404).json({ message: "Group not found." });
    if (!isGroupAdmin(group, requesterId)) {
      return res.status(403).json({ message: "Only group admins can delete the group." });
    }

    await Promise.all([
      GroupMessage.deleteMany({ groupId }),
      GroupRead.deleteMany({ groupId }),
      Group.deleteOne({ _id: groupId }),
    ]);

    // tell every member (online) first, then empty the socket room
    const room = getGroupRoomId(groupId);
    io.to(room).emit("groupDeleted", { groupId, deletedById: requesterId.toString() });
    io.in(room).socketsLeave(room);

    res.status(200).json({ success: true, groupId });
  } catch (error) {
    console.log("Error in deleteGroup controller:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};
