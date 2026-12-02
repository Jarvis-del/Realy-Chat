import { sendWelcomeEmail } from "../emails/emailHandlers.js";
import {
  generateTokens,
  clearAuthCookies,
  hashToken,
  verifyRefreshToken,
} from "../lib/utils.js";
import RefreshToken from "../models/RefreshToken.js";
import { uploadImage, handleUploadError } from "../lib/media.js";
import User from "../models/User.js";
import bcrypt from "bcryptjs";
import { ENV } from "../lib/env.js";

export const signup = async (req, res) => {
  const { fullName, email, password } = req.body;

  try {
    if (!fullName || !email || !password) {
      return res.status(400).json({ message: "All fields are required" });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }

    // check if emailis valid: regex
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ message: "Invalid email format" });
    }

    const user = await User.findOne({ email });
    if (user) return res.status(400).json({ message: "Email already exists" });

    // 123456 => $dnjasdkasj_?dmsakmk
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = new User({
      fullName,
      email,
      password: hashedPassword,
    });

    if (newUser) {
      // before CR:
      // generateToken(newUser._id, res);
      // await newUser.save();

      // after CR:
      // Persist user first, then issue auth cookie
      const savedUser = await newUser.save();
      await generateTokens(savedUser._id, res);

      res.status(201).json({
        _id: newUser._id,
        fullName: newUser.fullName,
        email: newUser.email,
        profilePic: newUser.profilePic,
      });

      try {
        await sendWelcomeEmail(savedUser.email, savedUser.fullName, ENV.CLIENT_URL);
      } catch (error) {
        console.error("Failed to send welcome email:", error);
      }
    } else {
      res.status(400).json({ message: "Invalid user data" });
    }
  } catch (error) {
    console.log("Error in signup controller:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const login = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "Email and password are required" });
  }

  try {
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ message: "Invalid credentials" });
    // never tell the client which one is incorrect: password or email

    const isPasswordCorrect = await bcrypt.compare(password, user.password);
    if (!isPasswordCorrect) return res.status(400).json({ message: "Invalid credentials" });

    await generateTokens(user._id, res);

    res.status(200).json({
      _id: user._id,
      fullName: user.fullName,
      email: user.email,
      profilePic: user.profilePic,
    });
  } catch (error) {
    console.error("Error in login controller:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// a refresh token may be presented twice within this window (e.g. two tabs
// refreshing at the same moment) without being treated as theft
const REFRESH_REUSE_GRACE_MS = 10 * 1000;

export const refresh = async (req, res) => {
  try {
    const token = req.cookies.refreshToken;
    if (!token) return res.status(401).json({ message: "Unauthorized - No refresh token" });

    let decoded;
    try {
      decoded = verifyRefreshToken(token);
    } catch {
      clearAuthCookies(res);
      return res.status(401).json({ message: "Session expired. Please log in again." });
    }

    const record = await RefreshToken.findOne({ tokenHash: hashToken(token) });

    // a validly-signed token that we no longer know about was already rotated or
    // revoked: someone is replaying it. Kill the whole session family.
    if (!record) {
      await RefreshToken.deleteMany({ family: decoded.fam });
      clearAuthCookies(res);
      return res.status(401).json({ message: "Session expired. Please log in again." });
    }

    if (record.usedAt && Date.now() - record.usedAt.getTime() > REFRESH_REUSE_GRACE_MS) {
      await RefreshToken.deleteMany({ family: record.family });
      clearAuthCookies(res);
      return res.status(401).json({ message: "Session expired. Please log in again." });
    }

    const userExists = await User.exists({ _id: decoded.userId });
    if (!userExists) {
      await RefreshToken.deleteMany({ family: record.family });
      clearAuthCookies(res);
      return res.status(401).json({ message: "Session expired. Please log in again." });
    }

    if (!record.usedAt) {
      record.usedAt = new Date();
      await record.save();
    }

    // rotate: hand out a brand new access + refresh pair in the same family
    await generateTokens(decoded.userId, res, record.family);

    res.status(200).json({ message: "Token refreshed" });
  } catch (error) {
    console.log("Error in refresh controller:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const logout = async (req, res) => {
  try {
    const token = req.cookies.refreshToken;
    if (token) {
      // revoke this session on the server, not just in the browser
      const record = await RefreshToken.findOneAndDelete({ tokenHash: hashToken(token) });
      if (record) await RefreshToken.deleteMany({ family: record.family });
    }
  } catch (error) {
    console.log("Error revoking refresh token on logout:", error.message);
  }

  clearAuthCookies(res);
  res.status(200).json({ message: "Logged out successfully" });
};

export const updateProfile = async (req, res) => {
  try {
    const { profilePic } = req.body;
    if (!profilePic) return res.status(400).json({ message: "Profile pic is required" });

    const userId = req.user._id;

    const profilePicUrl = await uploadImage(profilePic);

    // never send the password hash back to the browser
    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { profilePic: profilePicUrl },
      { new: true }
    ).select("-password");

    res.status(200).json(updatedUser);
  } catch (error) {
    if (handleUploadError(error, res)) return;
    console.log("Error in update profile:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
