import { uploadImage, uploadAudio, handleUploadError } from "../lib/media.js";
import { getReceiverSocketId, io } from "../lib/socket.js";
import Message from "../models/Message.js";
import User from "../models/User.js";

const REPLY_PREVIEW_FIELDS = "text image audio senderId";

export const getAllContacts = async (req, res) => {
  try {
    const loggedInUserId = req.user._id;
    const filteredUsers = await User.find({ _id: { $ne: loggedInUserId } }).select("-password");

    res.status(200).json(filteredUsers);
  } catch (error) {
    console.log("Error in getAllContacts:", error);
    res.status(500).json({ message: "Server error" });
  }
};

export const getMessagesByUserId = async (req, res) => {
  try {
    const myId = req.user._id;
    const { id: userToChatId } = req.params;

    const messages = await Message.find({
      $or: [
        { senderId: myId, receiverId: userToChatId },
        { senderId: userToChatId, receiverId: myId },
      ],
    }).populate({
      path: "replyTo",
      select: REPLY_PREVIEW_FIELDS,
      populate: { path: "senderId", select: "fullName" },
    });

    res.status(200).json(messages);
  } catch (error) {
    console.log("Error in getMessages controller: ", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const sendMessage = async (req, res) => {
  try {
    const { text, image, audio, replyTo } = req.body;
    const { id: receiverId } = req.params;
    const senderId = req.user._id;

    if (!text && !image && !audio) {
      return res.status(400).json({ message: "Text, image or voice message is required." });
    }
    if (senderId.equals(receiverId)) {
      return res.status(400).json({ message: "Cannot send messages to yourself." });
    }
    const receiverExists = await User.exists({ _id: receiverId });
    if (!receiverExists) {
      return res.status(404).json({ message: "Receiver not found." });
    }

    let imageUrl;
    if (image) {
      // upload base64 image to cloudinary
      imageUrl = await uploadImage(image);
    }

    let audioUrl;
    if (audio) {
      // upload base64 voice recording to cloudinary
      audioUrl = await uploadAudio(audio);
    }

    const newMessage = new Message({
      senderId,
      receiverId,
      text,
      image: imageUrl,
      audio: audioUrl,
      replyTo: replyTo || null,
    });

    await newMessage.save();
    await newMessage.populate({
      path: "replyTo",
      select: REPLY_PREVIEW_FIELDS,
      populate: { path: "senderId", select: "fullName" },
    });

    const receiverSocketId = getReceiverSocketId(receiverId);
    if (receiverSocketId) {
      io.to(receiverSocketId).emit("newMessage", newMessage);
    }

    res.status(201).json(newMessage);
  } catch (error) {
    if (handleUploadError(error, res)) return;
    console.log("Error in sendMessage controller: ", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};

// toggle an emoji reaction on a DM message (one reaction per user per message)
export const reactToMessage = async (req, res) => {
  try {
    const { id: messageId } = req.params;
    const { emoji } = req.body;
    const userId = req.user._id;

    if (!emoji) return res.status(400).json({ message: "emoji is required." });

    const message = await Message.findById(messageId);
    if (!message) return res.status(404).json({ message: "Message not found." });

    const isParticipant =
      message.senderId.equals(userId) || message.receiverId.equals(userId);
    if (!isParticipant) {
      return res.status(403).json({ message: "You cannot react to this message." });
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

    const payload = { messageId, reactions: message.reactions };

    // notify both participants so their UI updates live
    const receiverSocketId = getReceiverSocketId(message.receiverId);
    const senderSocketId = getReceiverSocketId(message.senderId);
    if (receiverSocketId) io.to(receiverSocketId).emit("messageReactionUpdated", payload);
    if (senderSocketId) io.to(senderSocketId).emit("messageReactionUpdated", payload);

    res.status(200).json(payload);
  } catch (error) {
    console.log("Error in reactToMessage controller: ", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const getChatPartners = async (req, res) => {
  try {
    const loggedInUserId = req.user._id;

    // find all the messages where the logged-in user is either sender or receiver
    const messages = await Message.find({
      $or: [{ senderId: loggedInUserId }, { receiverId: loggedInUserId }],
    });

    const chatPartnerIds = [
      ...new Set(
        messages.map((msg) =>
          msg.senderId.toString() === loggedInUserId.toString()
            ? msg.receiverId.toString()
            : msg.senderId.toString()
        )
      ),
    ];

    const chatPartners = await User.find({ _id: { $in: chatPartnerIds } }).select("-password");

    res.status(200).json(chatPartners);
  } catch (error) {
    console.error("Error in getChatPartners: ", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};

// unread DM counts for the logged-in user, grouped by sender: { [senderId]: count }
export const getUnreadCounts = async (req, res) => {
  try {
    const rows = await Message.aggregate([
      // $type "null" only matches messages that explicitly have readAt = null
      // (so old messages that predate the field are not counted as unread)
      { $match: { receiverId: req.user._id, readAt: { $type: "null" } } },
      { $group: { _id: "$senderId", count: { $sum: 1 } } },
    ]);

    const counts = {};
    rows.forEach((row) => {
      counts[row._id.toString()] = row.count;
    });

    res.status(200).json(counts);
  } catch (error) {
    console.log("Error in getUnreadCounts controller: ", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};

// mark every message the other user sent me as read
export const markMessagesRead = async (req, res) => {
  try {
    const { id: senderId } = req.params;

    await Message.updateMany(
      { senderId, receiverId: req.user._id, readAt: null },
      { $set: { readAt: new Date() } }
    );

    res.status(200).json({ success: true });
  } catch (error) {
    console.log("Error in markMessagesRead controller: ", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};
