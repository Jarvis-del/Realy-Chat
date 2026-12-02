import { create } from "zustand";
import { axiosInstance } from "../lib/axios";
import toast from "react-hot-toast";
import { useAuthStore } from "./useAuthStore";

// module-scoped handler references so we can remove *exactly* the listener we
// added (socket.off(event) with no handler would wipe out every listener for
// that event, including ones registered elsewhere - e.g. notifications)
let newMessageHandler = null;
let newGroupMessageHandler = null;
let reactionHandler = null;
let groupReactionHandler = null;
let notifyNewMessageHandler = null;
let notifyNewGroupMessageHandler = null;
let newGroupHandler = null;
let groupUpdatedHandler = null;
let removedFromGroupHandler = null;
let groupDeletedHandler = null;
let typingHandler = null;
let stopTypingHandler = null;
let groupTypingHandler = null;
let groupStopTypingHandler = null;
let reconnectHandler = null;

// typing indicator bookkeeping
const TYPING_REFRESH_MS = 2500; // re-send "typing" at most this often while the user keeps typing
const TYPING_IDLE_MS = 3000; // stop "typing" after this long without a keystroke
const TYPING_EXPIRE_MS = 5000; // hide someone's indicator if we hear nothing for this long
const typingExpiryTimers = {}; // `${chatKey}:${userId}` -> timeout id
let typingTarget = null; // { type: "user" | "group", id } the chat we last told "typing" about
let typingStopTimer = null;
let lastTypingEmitAt = 0;

function playNotificationSound() {
  const notificationSound = new Audio("/sounds/notification.mp3");
  notificationSound.currentTime = 0;
  notificationSound.play().catch((e) => console.log("Audio play failed:", e));
}

function showBrowserNotification({ title, body, icon, onClick }) {
  if (!("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  const notification = new Notification(title, {
    body,
    icon: icon || "/avatar.png",
  });
  notification.onclick = () => {
    window.focus();
    onClick?.();
    notification.close();
  };
}

// append a message only if one with the same _id isn't already in the list
// (the socket event and the HTTP response can both deliver the same message)
function appendUnique(messages, message) {
  if (messages.some((m) => m._id === message._id)) return messages;
  return [...messages, message];
}

function messagePreviewText(message) {
  if (message.text) return message.text;
  if (message.image) return "📷 Photo";
  if (message.audio) return "🎤 Voice message";
  return "New message";
}

export const useChatStore = create((set, get) => ({
  allContacts: [],
  chats: [],
  messages: [],
  activeTab: "chats",
  selectedUser: null,
  isUsersLoading: false,
  isMessagesLoading: false,
  isSoundEnabled: JSON.parse(localStorage.getItem("isSoundEnabled")) === true,
  isNotificationsEnabled: JSON.parse(localStorage.getItem("isNotificationsEnabled")) === true,

  // reply-to-message state (shared between DM and group chat input)
  replyingTo: null,

  // unread message counts keyed by conversation: { "user:<id>": n, "group:<id>": n }
  unreadCounts: {},

  // who is typing right now, keyed by conversation: { "user:<id>": { <userId>: true }, "group:<id>": { <userId>: "Name" } }
  typing: {},

  // ---- group chat state ----
  groups: [],
  selectedGroup: null,
  isGroupsLoading: false,
  isCreatingGroup: false,

  toggleSound: () => {
    localStorage.setItem("isSoundEnabled", !get().isSoundEnabled);
    set({ isSoundEnabled: !get().isSoundEnabled });
  },

  toggleNotifications: async () => {
    const turningOn = !get().isNotificationsEnabled;

    if (turningOn) {
      if (!("Notification" in window)) {
        toast.error("This browser doesn't support notifications");
        return;
      }
      if (Notification.permission === "denied") {
        toast.error("Notifications are blocked - enable them in your browser's site settings");
        return;
      }
      if (Notification.permission === "default") {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") return;
      }
    }

    localStorage.setItem("isNotificationsEnabled", turningOn);
    set({ isNotificationsEnabled: turningOn });
  },

  setActiveTab: (tab) => set({ activeTab: tab }),
  setSelectedUser: (selectedUser) => {
    get().stopTyping(); // tell the previous chat we stopped typing
    set({ selectedUser, selectedGroup: null, replyingTo: null });
    if (selectedUser) get().markConversationRead("user", selectedUser._id);
  },
  setSelectedGroup: (selectedGroup) => {
    get().stopTyping();
    set({ selectedGroup, selectedUser: null, replyingTo: null });
    if (selectedGroup) get().markConversationRead("group", selectedGroup._id);
  },
  setReplyingTo: (message) => set({ replyingTo: message }),
  clearReplyingTo: () => set({ replyingTo: null }),

  getAllContacts: async () => {
    set({ isUsersLoading: true });
    try {
      const res = await axiosInstance.get("/messages/contacts");
      set({ allContacts: res.data });
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          (error.request ? "Couldn't reach the server. Check that the backend is running." : "Something went wrong")
      );
    } finally {
      set({ isUsersLoading: false });
    }
  },
  // pass { silent: true } to refresh in the background without showing the loading skeleton
  getMyChatPartners: async ({ silent = false } = {}) => {
    if (!silent) set({ isUsersLoading: true });
    try {
      const res = await axiosInstance.get("/messages/chats");
      set({ chats: res.data });
    } catch (error) {
      if (!silent) toast.error(
        error.response?.data?.message ||
          (error.request ? "Couldn't reach the server. Check that the backend is running." : "Something went wrong")
      );
    } finally {
      if (!silent) set({ isUsersLoading: false });
    }
  },

  // ---- unread counts ----

  getUnreadCounts: async () => {
    try {
      const [dmRes, groupRes] = await Promise.all([
        axiosInstance.get("/messages/unread"),
        axiosInstance.get("/groups/unread"),
      ]);
      const counts = {};
      Object.entries(dmRes.data).forEach(([id, n]) => (counts[`user:${id}`] = n));
      Object.entries(groupRes.data).forEach(([id, n]) => (counts[`group:${id}`] = n));
      set({ unreadCounts: counts });
    } catch (error) {
      console.log("Error fetching unread counts:", error);
    }
  },

  incrementUnread: (key) => {
    const counts = get().unreadCounts;
    set({ unreadCounts: { ...counts, [key]: (counts[key] || 0) + 1 } });
  },

  // clears the badge right away and tells the server so it survives a reload
  markConversationRead: async (type, id) => {
    const key = `${type}:${id}`;
    if (get().unreadCounts[key]) {
      const next = { ...get().unreadCounts };
      delete next[key];
      set({ unreadCounts: next });
    }
    try {
      await axiosInstance.patch(type === "group" ? `/groups/${id}/read` : `/messages/${id}/read`);
    } catch (error) {
      console.log("Error marking conversation as read:", error);
    }
  },

  // used when the window regains focus while a conversation is open
  markOpenConversationRead: () => {
    const { selectedUser, selectedGroup } = get();
    if (selectedGroup) get().markConversationRead("group", selectedGroup._id);
    else if (selectedUser) get().markConversationRead("user", selectedUser._id);
  },

  // ---- typing indicators ----

  setTyping: (chatKey, userId, value) => {
    const timerKey = `${chatKey}:${userId}`;
    clearTimeout(typingExpiryTimers[timerKey]);
    const typing = get().typing;
    set({ typing: { ...typing, [chatKey]: { ...(typing[chatKey] || {}), [userId]: value } } });
    // safety net: if the "stop" event never arrives (tab closed, network drop)
    typingExpiryTimers[timerKey] = setTimeout(() => get().clearTyping(chatKey, userId), TYPING_EXPIRE_MS);
  },

  clearTyping: (chatKey, userId) => {
    const timerKey = `${chatKey}:${userId}`;
    clearTimeout(typingExpiryTimers[timerKey]);
    delete typingExpiryTimers[timerKey];

    const chatTyping = get().typing[chatKey];
    if (!chatTyping || !(userId in chatTyping)) return;

    const nextChat = { ...chatTyping };
    delete nextChat[userId];
    const next = { ...get().typing };
    if (Object.keys(nextChat).length > 0) next[chatKey] = nextChat;
    else delete next[chatKey];
    set({ typing: next });
  },

  // call on every keystroke in the message box; throttled so we don't spam the socket
  notifyTyping: () => {
    const { selectedUser, selectedGroup } = get();
    const socket = useAuthStore.getState().socket;
    if (!socket?.connected || (!selectedUser && !selectedGroup)) return;

    const target = selectedGroup
      ? { type: "group", id: selectedGroup._id }
      : { type: "user", id: selectedUser._id };

    const targetChanged =
      !typingTarget || typingTarget.type !== target.type || typingTarget.id !== target.id;
    if (targetChanged) get().stopTyping();

    const now = Date.now();
    if (targetChanged || now - lastTypingEmitAt > TYPING_REFRESH_MS) {
      if (target.type === "group") socket.emit("groupTyping", { groupId: target.id });
      else socket.emit("typing", { receiverId: target.id });
      lastTypingEmitAt = now;
    }
    typingTarget = target;

    clearTimeout(typingStopTimer);
    typingStopTimer = setTimeout(() => get().stopTyping(), TYPING_IDLE_MS);
  },

  stopTyping: () => {
    clearTimeout(typingStopTimer);
    typingStopTimer = null;
    if (!typingTarget) return;

    const target = typingTarget;
    typingTarget = null;
    lastTypingEmitAt = 0;

    const socket = useAuthStore.getState().socket;
    if (!socket?.connected) return;
    if (target.type === "group") socket.emit("groupStopTyping", { groupId: target.id });
    else socket.emit("stopTyping", { receiverId: target.id });
  },

  // listens for other people's typing events; kept subscribed for the whole session
  subscribeToTyping: () => {
    const socket = useAuthStore.getState().socket;
    if (!socket) return;

    typingHandler = ({ userId }) => get().setTyping(`user:${userId}`, userId, true);
    stopTypingHandler = ({ userId }) => get().clearTyping(`user:${userId}`, userId);
    groupTypingHandler = ({ groupId, userId, fullName }) => {
      if (userId === useAuthStore.getState().authUser?._id) return;
      get().setTyping(`group:${groupId}`, userId, fullName || "Someone");
    };
    groupStopTypingHandler = ({ groupId, userId }) => get().clearTyping(`group:${groupId}`, userId);

    socket.on("typing", typingHandler);
    socket.on("stopTyping", stopTypingHandler);
    socket.on("groupTyping", groupTypingHandler);
    socket.on("groupStopTyping", groupStopTypingHandler);
  },

  unsubscribeFromTyping: () => {
    const socket = useAuthStore.getState().socket;
    if (!socket) return;
    if (typingHandler) socket.off("typing", typingHandler);
    if (stopTypingHandler) socket.off("stopTyping", stopTypingHandler);
    if (groupTypingHandler) socket.off("groupTyping", groupTypingHandler);
    if (groupStopTypingHandler) socket.off("groupStopTyping", groupStopTypingHandler);
    typingHandler = stopTypingHandler = groupTypingHandler = groupStopTypingHandler = null;
  },

  getMessagesByUserId: async (userId) => {
    set({ isMessagesLoading: true });
    try {
      const res = await axiosInstance.get(`/messages/${userId}`);
      set({ messages: res.data });
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          (error.request ? "Couldn't reach the server. Check that the backend is running." : "Something went wrong")
      );
    } finally {
      set({ isMessagesLoading: false });
    }
  },

  sendMessage: async (messageData) => {
    const { selectedUser, messages, replyingTo } = get();
    const { authUser } = useAuthStore.getState();

    const tempId = `temp-${Date.now()}`;

    const optimisticMessage = {
      _id: tempId,
      senderId: authUser._id,
      receiverId: selectedUser._id,
      text: messageData.text,
      image: messageData.image,
      audio: messageData.audio,
      replyTo: replyingTo,
      createdAt: new Date().toISOString(),
      isOptimistic: true, // flag to identify optimistic messages (optional)
    };
    // immidetaly update the ui by adding the message
    set({ messages: [...messages, optimisticMessage], replyingTo: null });

    try {
      const res = await axiosInstance.post(`/messages/send/${selectedUser._id}`, {
        ...messageData,
        replyTo: replyingTo?._id,
      });
      set({ messages: appendUnique(get().messages.filter((m) => m._id !== tempId), res.data) });
    } catch (error) {
      // remove optimistic message on failure
      set({ messages: get().messages.filter((m) => m._id !== tempId) });
      toast.error(
        error.response?.data?.message ||
          (error.request ? "Couldn't reach the server. Check that the backend is running." : "Something went wrong")
      );
    }
  },

  reactToMessage: async (messageId, emoji) => {
    try {
      await axiosInstance.patch(`/messages/${messageId}/react`, { emoji });
      // the server also echoes the update back over the socket, but we apply
      // it locally right away too so the sender's own click feels instant
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          (error.request ? "Couldn't reach the server. Check that the backend is running." : "Something went wrong")
      );
    }
  },

  subscribeToMessages: () => {
    const { selectedUser, isSoundEnabled } = get();
    if (!selectedUser) return;

    const socket = useAuthStore.getState().socket;
    if (newMessageHandler) socket.off("newMessage", newMessageHandler);

    newMessageHandler = (newMessage) => {
      const isMessageSentFromSelectedUser = newMessage.senderId === selectedUser._id;
      if (!isMessageSentFromSelectedUser) return;

      set({ messages: appendUnique(get().messages, newMessage) });

      if (isSoundEnabled) playNotificationSound();
    };
    socket.on("newMessage", newMessageHandler);
  },

  unsubscribeFromMessages: () => {
    const socket = useAuthStore.getState().socket;
    if (newMessageHandler) {
      socket.off("newMessage", newMessageHandler);
      newMessageHandler = null;
    }
  },

  // ---- group chat actions ----

  getMyGroups: async () => {
    set({ isGroupsLoading: true });
    try {
      const res = await axiosInstance.get("/groups");
      set({ groups: res.data });
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          (error.request ? "Couldn't reach the server. Check that the backend is running." : "Something went wrong")
      );
    } finally {
      set({ isGroupsLoading: false });
    }
  },

  createGroup: async ({ name, memberIds }) => {
    set({ isCreatingGroup: true });
    try {
      const res = await axiosInstance.post("/groups", { name, memberIds });
      // the server also pushes "newGroup" over the socket, which can arrive before this
      // response - so replace any copy that is already in the list instead of adding another
      set({ groups: [res.data, ...get().groups.filter((g) => g._id !== res.data._id)] });
      toast.success("Group created successfully!");
      return res.data;
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          (error.request ? "Couldn't reach the server. Check that the backend is running." : "Something went wrong")
      );
      return null;
    } finally {
      set({ isCreatingGroup: false });
    }
  },

  // forgets everything the UI holds about a group (list entry, open chat, badge, typing)
  removeGroupLocally: (groupId) => {
    const unreadCounts = { ...get().unreadCounts };
    delete unreadCounts[`group:${groupId}`];
    const typing = { ...get().typing };
    delete typing[`group:${groupId}`];
    set({
      groups: get().groups.filter((g) => g._id !== groupId),
      selectedGroup: get().selectedGroup?._id === groupId ? null : get().selectedGroup,
      messages: get().selectedGroup?._id === groupId ? [] : get().messages,
      unreadCounts,
      typing,
    });
  },

  // admin-only: permanently deletes the group and all its messages
  deleteGroup: async (groupId) => {
    try {
      await axiosInstance.delete(`/groups/${groupId}`);
      get().removeGroupLocally(groupId);
      toast.success("Group deleted");
      return true;
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          (error.request ? "Couldn't reach the server. Check that the backend is running." : "Something went wrong")
      );
      return false;
    }
  },

  getGroupMessages: async (groupId) => {
    set({ isMessagesLoading: true });
    try {
      const res = await axiosInstance.get(`/groups/${groupId}/messages`);
      set({ messages: res.data });
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          (error.request ? "Couldn't reach the server. Check that the backend is running." : "Something went wrong")
      );
    } finally {
      set({ isMessagesLoading: false });
    }
  },

  sendGroupMessage: async (messageData) => {
    const { selectedGroup, messages, replyingTo } = get();
    const { authUser } = useAuthStore.getState();

    const tempId = `temp-${Date.now()}`;

    const optimisticMessage = {
      _id: tempId,
      groupId: selectedGroup._id,
      senderId: { _id: authUser._id, fullName: authUser.fullName, profilePic: authUser.profilePic },
      text: messageData.text,
      image: messageData.image,
      audio: messageData.audio,
      replyTo: replyingTo,
      createdAt: new Date().toISOString(),
      isOptimistic: true,
    };
    set({ messages: [...messages, optimisticMessage], replyingTo: null });

    try {
      const res = await axiosInstance.post(`/groups/${selectedGroup._id}/send`, {
        ...messageData,
        replyTo: replyingTo?._id,
      });
      set({ messages: appendUnique(get().messages.filter((m) => m._id !== tempId), res.data) });
    } catch (error) {
      set({ messages: get().messages.filter((m) => m._id !== tempId) });
      toast.error(
        error.response?.data?.message ||
          (error.request ? "Couldn't reach the server. Check that the backend is running." : "Something went wrong")
      );
    }
  },

  reactToGroupMessage: async (groupId, messageId, emoji) => {
    try {
      await axiosInstance.patch(`/groups/${groupId}/messages/${messageId}/react`, { emoji });
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          (error.request ? "Couldn't reach the server. Check that the backend is running." : "Something went wrong")
      );
    }
  },

  addGroupMember: async (groupId, memberId) => {
    try {
      const res = await axiosInstance.post(`/groups/${groupId}/members`, { memberId });
      set({
        groups: get().groups.map((g) => (g._id === groupId ? res.data : g)),
        selectedGroup: get().selectedGroup?._id === groupId ? res.data : get().selectedGroup,
      });
      toast.success("Member added");
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          (error.request ? "Couldn't reach the server. Check that the backend is running." : "Something went wrong")
      );
    }
  },

  removeGroupMember: async (groupId, memberId) => {
    try {
      const res = await axiosInstance.delete(`/groups/${groupId}/members/${memberId}`);
      set({
        groups: get().groups.map((g) => (g._id === groupId ? res.data : g)),
        selectedGroup: get().selectedGroup?._id === groupId ? res.data : get().selectedGroup,
      });
      toast.success("Member removed");
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          (error.request ? "Couldn't reach the server. Check that the backend is running." : "Something went wrong")
      );
    }
  },

  makeGroupAdmin: async (groupId, memberId) => {
    try {
      const res = await axiosInstance.post(`/groups/${groupId}/admins/${memberId}`);
      set({
        groups: get().groups.map((g) => (g._id === groupId ? res.data : g)),
        selectedGroup: get().selectedGroup?._id === groupId ? res.data : get().selectedGroup,
      });
      toast.success("Member is now an admin");
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          (error.request ? "Couldn't reach the server. Check that the backend is running." : "Something went wrong")
      );
    }
  },

  removeGroupAdmin: async (groupId, memberId) => {
    try {
      const res = await axiosInstance.delete(`/groups/${groupId}/admins/${memberId}`);
      set({
        groups: get().groups.map((g) => (g._id === groupId ? res.data : g)),
        selectedGroup: get().selectedGroup?._id === groupId ? res.data : get().selectedGroup,
      });
      toast.success("Admin removed");
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          (error.request ? "Couldn't reach the server. Check that the backend is running." : "Something went wrong")
      );
    }
  },

  subscribeToGroupMessages: () => {
    const { selectedGroup, isSoundEnabled } = get();
    if (!selectedGroup) return;

    const socket = useAuthStore.getState().socket;
    const { authUser } = useAuthStore.getState();
    if (newGroupMessageHandler) socket.off("newGroupMessage", newGroupMessageHandler);

    newGroupMessageHandler = (newMessage) => {
      const isForSelectedGroup = newMessage.groupId === selectedGroup._id;
      if (!isForSelectedGroup) return;

      // our own message is added from the HTTP response; the server also
      // broadcasts it to the whole room (including us), so skip it here
      const isMine = newMessage.senderId?._id === authUser._id;
      if (isMine) return;

      set({ messages: appendUnique(get().messages, newMessage) });

      if (isSoundEnabled) playNotificationSound();
    };
    socket.on("newGroupMessage", newGroupMessageHandler);
  },

  unsubscribeFromGroupMessages: () => {
    const socket = useAuthStore.getState().socket;
    if (newGroupMessageHandler) {
      socket.off("newGroupMessage", newGroupMessageHandler);
      newGroupMessageHandler = null;
    }
  },

  // live-update reactions on whichever conversation is currently open; safe to
  // keep subscribed for the whole session (registered once from ChatPage)
  subscribeToMessageUpdates: () => {
    const socket = useAuthStore.getState().socket;
    if (!socket) return;

    reactionHandler = ({ messageId, reactions }) => {
      set({
        messages: get().messages.map((m) => (m._id === messageId ? { ...m, reactions } : m)),
      });
    };
    groupReactionHandler = ({ messageId, reactions }) => {
      set({
        messages: get().messages.map((m) => (m._id === messageId ? { ...m, reactions } : m)),
      });
    };
    socket.on("messageReactionUpdated", reactionHandler);
    socket.on("groupMessageReactionUpdated", groupReactionHandler);
  },

  unsubscribeFromMessageUpdates: () => {
    const socket = useAuthStore.getState().socket;
    if (!socket) return;
    if (reactionHandler) socket.off("messageReactionUpdated", reactionHandler);
    if (groupReactionHandler) socket.off("groupMessageReactionUpdated", groupReactionHandler);
    reactionHandler = null;
    groupReactionHandler = null;
  },

  // browser-tab notifications for messages that arrive in a conversation the
  // user isn't currently looking at (or while the tab is unfocused); kept
  // subscribed for the whole session regardless of which chat is open
  subscribeToNotifications: () => {
    const socket = useAuthStore.getState().socket;
    if (!socket) return;

    notifyNewMessageHandler = (message) => {
      const { selectedUser, selectedGroup } = get();
      const isOpenConversation = selectedUser?._id === message.senderId && !selectedGroup;
      const isViewing = isOpenConversation && document.hasFocus();

      // the sender obviously stopped typing once their message arrived
      get().clearTyping(`user:${message.senderId}`, message.senderId);

      // unread badge: skip (and mark as read) when the user is looking at this chat
      if (isViewing) get().markConversationRead("user", message.senderId);
      else get().incrementUnread(`user:${message.senderId}`);

      // first message from someone new: make them show up in the chats list
      if (!get().chats.some((c) => c._id === message.senderId)) {
        get().getMyChatPartners({ silent: true });
      }

      if (!get().isNotificationsEnabled || isViewing) return;

      const sender = [...get().chats, ...get().allContacts].find((u) => u._id === message.senderId);

      showBrowserNotification({
        title: sender?.fullName || "New message",
        body: messagePreviewText(message),
        icon: sender?.profilePic,
        onClick: () => {
          if (sender) get().setSelectedUser(sender);
        },
      });
    };

    notifyNewGroupMessageHandler = (message) => {
      const { authUser } = useAuthStore.getState();
      if (message.senderId?._id === authUser._id) return; // our own message: no badge, no notification

      const { selectedGroup, selectedUser } = get();
      const isOpenConversation = selectedGroup?._id === message.groupId && !selectedUser;
      const isViewing = isOpenConversation && document.hasFocus();

      get().clearTyping(`group:${message.groupId}`, message.senderId?._id);

      if (isViewing) get().markConversationRead("group", message.groupId);
      else get().incrementUnread(`group:${message.groupId}`);

      if (!get().isNotificationsEnabled || isViewing) return;

      const group = get().groups.find((g) => g._id === message.groupId);

      showBrowserNotification({
        title: group ? `${message.senderId?.fullName} in ${group.name}` : message.senderId?.fullName,
        body: messagePreviewText(message),
        icon: message.senderId?.profilePic,
        onClick: () => {
          if (group) get().setSelectedGroup(group);
        },
      });
    };

    // after a dropped connection we may have missed messages: re-sync the badges
    reconnectHandler = () => get().getUnreadCounts();

    socket.on("newMessage", notifyNewMessageHandler);
    socket.on("newGroupMessage", notifyNewGroupMessageHandler);
    socket.on("connect", reconnectHandler);
  },

  unsubscribeFromNotifications: () => {
    const socket = useAuthStore.getState().socket;
    if (!socket) return;
    if (notifyNewMessageHandler) socket.off("newMessage", notifyNewMessageHandler);
    if (notifyNewGroupMessageHandler) socket.off("newGroupMessage", notifyNewGroupMessageHandler);
    if (reconnectHandler) socket.off("connect", reconnectHandler);
    notifyNewMessageHandler = null;
    notifyNewGroupMessageHandler = null;
    reconnectHandler = null;
  },

  // keep the groups list in sync with realtime membership/creation events;
  // safe to call once, e.g. right after the socket connects
  subscribeToGroupUpdates: () => {
    const socket = useAuthStore.getState().socket;
    if (!socket) return;

    newGroupHandler = (group) => {
      const exists = get().groups.some((g) => g._id === group._id);
      if (!exists) set({ groups: [group, ...get().groups] });
    };

    groupDeletedHandler = ({ groupId, deletedById }) => {
      const group = get().groups.find((g) => g._id === groupId);
      if (!group) return; // already gone (e.g. we deleted it ourselves)
      get().removeGroupLocally(groupId);
      if (deletedById !== useAuthStore.getState().authUser?._id) {
        toast(`The group "${group.name}" was deleted by an admin`);
      }
    };

    groupUpdatedHandler = (updatedGroup) => {
      set({
        groups: get().groups.map((g) => (g._id === updatedGroup._id ? updatedGroup : g)),
        selectedGroup:
          get().selectedGroup?._id === updatedGroup._id ? updatedGroup : get().selectedGroup,
      });
    };

    removedFromGroupHandler = ({ groupId, memberId }) => {
      const { authUser } = useAuthStore.getState();
      if (memberId !== authUser._id) return;
      const unreadCounts = { ...get().unreadCounts };
      delete unreadCounts[`group:${groupId}`];
      set({
        groups: get().groups.filter((g) => g._id !== groupId),
        selectedGroup: get().selectedGroup?._id === groupId ? null : get().selectedGroup,
        unreadCounts,
      });
      toast("You were removed from a group");
    };

    socket.on("newGroup", newGroupHandler);
    socket.on("groupUpdated", groupUpdatedHandler);
    socket.on("removedFromGroup", removedFromGroupHandler);
    socket.on("groupDeleted", groupDeletedHandler);
  },

  unsubscribeFromGroupUpdates: () => {
    const socket = useAuthStore.getState().socket;
    if (!socket) return;
    if (newGroupHandler) socket.off("newGroup", newGroupHandler);
    if (groupUpdatedHandler) socket.off("groupUpdated", groupUpdatedHandler);
    if (removedFromGroupHandler) socket.off("removedFromGroup", removedFromGroupHandler);
    if (groupDeletedHandler) socket.off("groupDeleted", groupDeletedHandler);
    newGroupHandler = null;
    groupUpdatedHandler = null;
    removedFromGroupHandler = null;
  },
}));
