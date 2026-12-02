import jwt from "jsonwebtoken";
import crypto from "crypto";
import { ENV } from "./env.js";
import RefreshToken from "../models/RefreshToken.js";

// short-lived access token (sent on every request) + long-lived refresh token
// (only sent to /api/auth/refresh, rotated on every use)
export const ACCESS_TOKEN_TTL_MS = 15 * 60 * 1000; // 15 minutes
export const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const baseCookieOptions = {
  httpOnly: true, // prevent XSS attacks: cross-site scripting
  sameSite: "strict", // CSRF attacks
  secure: ENV.NODE_ENV === "development" ? false : true,
};

const accessCookieOptions = { ...baseCookieOptions, path: "/", maxAge: ACCESS_TOKEN_TTL_MS };
// the refresh cookie is only ever sent to the auth routes, never with normal API calls
const refreshCookieOptions = {
  ...baseCookieOptions,
  path: "/api/auth",
  maxAge: REFRESH_TOKEN_TTL_MS,
};

export const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

const assertSecrets = () => {
  if (!ENV.JWT_SECRET) throw new Error("JWT_SECRET is not configured");
  if (!ENV.JWT_REFRESH_SECRET) throw new Error("JWT_REFRESH_SECRET is not configured");
};

// verify helpers - both check the `type` claim so a refresh token can never be
// used as an access token (they are also signed with different secrets)
export const verifyAccessToken = (token) => {
  const decoded = jwt.verify(token, ENV.JWT_SECRET);
  if (decoded.type !== "access") throw new jwt.JsonWebTokenError("Wrong token type");
  return decoded;
};

export const verifyRefreshToken = (token) => {
  const decoded = jwt.verify(token, ENV.JWT_REFRESH_SECRET);
  if (decoded.type !== "refresh") throw new jwt.JsonWebTokenError("Wrong token type");
  return decoded;
};

// issues a fresh access + refresh token pair, stores the refresh token (hashed)
// and sets both as httpOnly cookies. Pass `family` when rotating an existing
// session so the whole chain stays linked together.
export const generateTokens = async (userId, res, family = crypto.randomUUID()) => {
  assertSecrets();

  const accessToken = jwt.sign({ userId, type: "access" }, ENV.JWT_SECRET, {
    expiresIn: Math.floor(ACCESS_TOKEN_TTL_MS / 1000),
  });

  const refreshToken = jwt.sign(
    { userId, type: "refresh", fam: family, jti: crypto.randomUUID() },
    ENV.JWT_REFRESH_SECRET,
    { expiresIn: Math.floor(REFRESH_TOKEN_TTL_MS / 1000) }
  );

  await RefreshToken.create({
    userId,
    family,
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
  });

  res.cookie("jwt", accessToken, accessCookieOptions);
  res.cookie("refreshToken", refreshToken, refreshCookieOptions);

  return { accessToken, refreshToken };
};

export const clearAuthCookies = (res) => {
  // options (especially path) must match the ones used when the cookie was set
  res.clearCookie("jwt", { ...baseCookieOptions, path: "/" });
  res.clearCookie("refreshToken", { ...baseCookieOptions, path: "/api/auth" });
};
