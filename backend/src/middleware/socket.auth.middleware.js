import User from "../models/User.js";
import { verifyAccessToken } from "../lib/utils.js";

export const socketAuthMiddleware = async (socket, next) => {
  try {
    // extract token from http-only cookies
    const token = socket.handshake.headers.cookie
      ?.split("; ")
      .find((row) => row.startsWith("jwt="))
      ?.split("=")[1];

    if (!token) {
      console.log("Socket connection rejected: No token provided");
      return next(new Error("Unauthorized - No Token Provided"));
    }

    // verify the token
    // (throws if the token is expired, tampered with, or not an access token)
    const decoded = verifyAccessToken(token);

    // find the user fromdb
    const user = await User.findById(decoded.userId).select("-password");
    if (!user) {
      console.log("Socket connection rejected: User not found");
      return next(new Error("User not found"));
    }

    // attach user info to socket
    socket.user = user;
    socket.userId = user._id.toString();

    console.log(`Socket authenticated for user: ${user.fullName} (${user._id})`);

    next();
  } catch (error) {
    console.log("Error in socket authentication:", error.message);
    // the client reads this message: an expired token means "refresh, then reconnect"
    if (error.name === "TokenExpiredError") return next(new Error("Unauthorized - Token expired"));
    next(new Error("Unauthorized - Authentication failed"));
  }
};
