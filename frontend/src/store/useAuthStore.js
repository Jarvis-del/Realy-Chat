import { create } from "zustand";
import {
  axiosInstance,
  refreshAccessToken,
  setAuthFailureHandler,
  notifyAuthFailure,
} from "../lib/axios";
import toast from "react-hot-toast";
import { io } from "socket.io-client";

const BASE_URL = import.meta.env.MODE === "development" ? "http://localhost:3000" : "/";

// true while we are retrying a socket connection after refreshing the token;
// stops an endless refresh -> reconnect -> reject loop
let socketAuthRetried = false;

export const useAuthStore = create((set, get) => ({
  authUser: null,
  isCheckingAuth: true,
  isSigningUp: false,
  isLoggingIn: false,
  socket: null,
  onlineUsers: [],
  lastSeenMap: {}, // { userId: isoDateString } updated live via socket

  // resolves a display-relevant last-seen timestamp for a user: prefer the
  // live socket-pushed value, fall back to whatever came with the user object
  getLastSeen: (user) => get().lastSeenMap[user?._id] || user?.lastSeen || null,

  checkAuth: async () => {
    try {
      const res = await axiosInstance.get("/auth/check");
      set({ authUser: res.data });
      get().connectSocket();
    } catch (error) {
      console.log("Error in authCheck:", error);
      set({ authUser: null });
    } finally {
      set({ isCheckingAuth: false });
    }
  },

  signup: async (data) => {
    set({ isSigningUp: true });
    try {
      const res = await axiosInstance.post("/auth/signup", data);
      set({ authUser: res.data });

      toast.success("Account created successfully!");
      get().connectSocket();
    } catch (error) {
      toast.error(error.response?.data?.message || "Something went wrong");
    } finally {
      set({ isSigningUp: false });
    }
  },

  login: async (data) => {
    set({ isLoggingIn: true });
    try {
      const res = await axiosInstance.post("/auth/login", data);
      set({ authUser: res.data });

      toast.success("Logged in successfully");

      get().connectSocket();
    } catch (error) {
      toast.error(error.response?.data?.message || "Something went wrong");
    } finally {
      set({ isLoggingIn: false });
    }
  },

  logout: async () => {
    try {
      await axiosInstance.post("/auth/logout");
      set({ authUser: null });
      toast.success("Logged out successfully");
      get().disconnectSocket();
    } catch (error) {
      toast.error("Error logging out");
      console.log("Logout error:", error);
    }
  },

  updateProfile: async (data) => {
    try {
      const res = await axiosInstance.put("/auth/update-profile", data);
      set({ authUser: res.data });
      toast.success("Profile updated successfully");
      return true;
    } catch (error) {
      console.log("Error in update profile:", error);
      toast.error(error.response?.data?.message || "Something went wrong");
      return false;
    }
  },

  connectSocket: () => {
    const { authUser } = get();
    if (!authUser || get().socket?.connected) return;

    const socket = io(BASE_URL, {
      withCredentials: true, // this ensures cookies are sent with the connection
    });

    socket.connect();

    set({ socket });

    socket.on("connect", () => {
      socketAuthRetried = false;
    });

    // the handshake is rejected when the access token has expired. socket.io does
    // not retry on its own for auth errors, so refresh the token and reconnect once.
    socket.on("connect_error", async (error) => {
      if (!/unauthorized/i.test(error.message)) return;
      if (socketAuthRetried) {
        notifyAuthFailure();
        return;
      }
      socketAuthRetried = true;
      try {
        await refreshAccessToken();
        socket.connect();
      } catch {
        notifyAuthFailure();
      }
    });

    // listen for online users event
    socket.on("getOnlineUsers", (userIds) => {
      set({ onlineUsers: userIds });
    });

    // listen for granular presence updates (fired when a user disconnects)
    socket.on("userLastSeen", ({ userId, lastSeen }) => {
      set({ lastSeenMap: { ...get().lastSeenMap, [userId]: lastSeen } });
    });
  },

  disconnectSocket: () => {
    if (get().socket?.connected) get().socket.disconnect();
  },
}));

// if the refresh token is gone/expired/revoked, drop the session locally
setAuthFailureHandler(() => {
  const { authUser, disconnectSocket } = useAuthStore.getState();
  if (!authUser) return; // already logged out (e.g. the first auth check on page load)
  disconnectSocket();
  useAuthStore.setState({ authUser: null });
  toast.error("Your session expired. Please log in again.");
});
