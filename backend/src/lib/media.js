import cloudinary from "./cloudinary.js";
import { ENV } from "./env.js";

// an error that carries the HTTP status and a message that is safe to show to the user
export class UploadError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const IMAGE_DATA_URL = /^data:image\/(png|jpe?g|gif|webp|avif|heic|heif|bmp);base64,/i;
const AUDIO_DATA_URL = /^data:audio\/[a-z0-9.+-]+(;[a-z0-9=.+-]+)*;base64,/i;

const assertCloudinaryConfigured = () => {
  if (!ENV.CLOUDINARY_CLOUD_NAME || !ENV.CLOUDINARY_API_KEY || !ENV.CLOUDINARY_API_SECRET) {
    console.log("Cloudinary is not configured (CLOUDINARY_* values missing in .env)");
    throw new UploadError("Uploads are not set up on the server (Cloudinary settings missing).", 500);
  }
};

const upload = async (dataUrl, options, label) => {
  assertCloudinaryConfigured();
  try {
    const result = await cloudinary.uploader.upload(dataUrl, options);
    return result.secure_url;
  } catch (error) {
    // Cloudinary errors carry the useful reason (bad key, quota, unsupported file...)
    const reason = error?.message || error?.error?.message || String(error);
    console.log(`Cloudinary ${label} upload failed:`, reason);
    // outside production, show Cloudinary's reason (bad key, wrong cloud name, quota...) so it is easy to debug
    const detail = ENV.NODE_ENV === "production" ? "" : ` (${reason})`;
    throw new UploadError(`Couldn't upload the ${label}. Please try again.${detail}`, 502);
  }
};

export const uploadImage = async (dataUrl) => {
  if (typeof dataUrl !== "string" || !IMAGE_DATA_URL.test(dataUrl)) {
    throw new UploadError("That file isn't a supported image.", 400);
  }
  return upload(dataUrl, undefined, "image");
};

// voice messages are stored under Cloudinary's "video" resource type
export const uploadAudio = async (dataUrl) => {
  if (typeof dataUrl !== "string" || !AUDIO_DATA_URL.test(dataUrl)) {
    throw new UploadError("That file isn't a supported audio recording.", 400);
  }
  return upload(dataUrl, { resource_type: "video" }, "voice message");
};

// turns an UploadError into a JSON response; returns true if it handled the error
export const handleUploadError = (error, res) => {
  if (error instanceof UploadError) {
    res.status(error.status).json({ message: error.message });
    return true;
  }
  return false;
};
