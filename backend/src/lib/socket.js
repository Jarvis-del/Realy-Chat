import { Server } from "socket.io";
import http from "http";
import express from "express";
import { ENV } from "./env.js";
import { socketAuthMiddleware } from "../middleware/socket.auth.middleware.js";
import Group from "../models/Group.js";
import User from "../models/User.js";

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: [ENV.CLIENT_URL],
    credentials: true,
  },
});

// apply authentication middleware to all socket connections
io.use(socketAuthMiddleware);

// we will use this function to check if the user is online or not
export function getReceiverSocketId(userId) {
  return userSocketMap[userId];
}

// helper to build a consistent room name for a group
export function getGroupRoomId(groupId) {
  return `group:${groupId}`;
}

// makes the given user's active socket (if online) join a group room
// used when a user is added to a group after it was created
export function joinUserToGroupRoom(userId, groupId) {
  const socketId = userSocketMap[userId];
  if (!socketId) return;
  const socket = io.sockets.sockets.get(socketId);
  if (socket) socket.join(getGroupRoomId(groupId));
}

// makes the given user's active socket (if online) leave a group room
// used when a user is removed from a group
export function removeUserFromGroupRoom(userId, groupId) {
  const socketId = userSocketMap[userId];
  if (!socketId) return;
  const socket = io.sockets.sockets.get(socketId);
  if (socket) socket.leave(getGroupRoomId(groupId));
}

// this is for storig online users
const userSocketMap = {}; // {userId:socketId}

io.on("connection", async (socket) => {
  console.log("A user connected", socket.user.fullName);

  const userId = socket.userId;
  userSocketMap[userId] = socket.id;

  // io.emit() is used to send events to all connected clients
  io.emit("getOnlineUsers", Object.keys(userSocketMap));

  // join a room for every group this user belongs to, so group messages
  // can be broadcast with a single io.to(room).emit(...) call
  try {
    const groups = await Group.find({ members: userId }).select("_id");
    groups.forEach((group) => socket.join(getGroupRoomId(group._id)));
  } catch (error) {
    console.log("Error joining group rooms:", error.message);
  }

  // ---- typing indicators ----
  // payloads come straight from clients, so never trust their shape (a null or
  // non-object payload must not be able to throw inside a handler)
  const getPayload = (payload) => (payload && typeof payload === "object" ? payload : {});
  const isOnlineUserId = (id) => typeof id === "string" && Object.hasOwn(userSocketMap, id);

  // DM: forward to the other person's socket only
  socket.on("typing", (payload) => {
    const { receiverId } = getPayload(payload);
    if (!isOnlineUserId(receiverId)) return;
    io.to(userSocketMap[receiverId]).emit("typing", { userId });
  });
  socket.on("stopTyping", (payload) => {
    const { receiverId } = getPayload(payload);
    if (!isOnlineUserId(receiverId)) return;
    io.to(userSocketMap[receiverId]).emit("stopTyping", { userId });
  });

  // group: only members can broadcast. Membership == being in the group's room
  // (rooms are kept in sync when members are added/removed), so no DB lookup needed
  socket.on("groupTyping", (payload) => {
    const { groupId } = getPayload(payload);
    if (typeof groupId !== "string") return;
    const room = getGroupRoomId(groupId);
    if (!socket.rooms.has(room)) return;
    socket.to(room).emit("groupTyping", { groupId, userId, fullName: socket.user.fullName });
  });
  socket.on("groupStopTyping", (payload) => {
    const { groupId } = getPayload(payload);
    if (typeof groupId !== "string") return;
    const room = getGroupRoomId(groupId);
    if (!socket.rooms.has(room)) return;
    socket.to(room).emit("groupStopTyping", { groupId, userId });
  });

  // with socket.on we listen for events from clients
  socket.on("disconnect", async () => {
    console.log("A user disconnected", socket.user.fullName);
    delete userSocketMap[userId];
    io.emit("getOnlineUsers", Object.keys(userSocketMap));

    // record when this user was last seen so offline users can show
    // "last seen X ago" instead of just "Offline"
    try {
      const lastSeen = new Date();
      await User.findByIdAndUpdate(userId, { lastSeen });
      io.emit("userLastSeen", { userId, lastSeen });
    } catch (error) {
      console.log("Error updating lastSeen:", error.message);
    }
  });
});

export { io, app, server };
