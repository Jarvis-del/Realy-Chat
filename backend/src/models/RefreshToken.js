import mongoose from "mongoose";

// one document per issued refresh token. Only a SHA-256 hash of the token is
// stored, so a database leak does not expose usable tokens.
const refreshTokenSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
    },
    // every token issued from one login shares a family id, so if a stolen
    // token is replayed we can revoke just that session (not every device)
    family: {
      type: String,
      required: true,
      index: true,
    },
    // set the first time this token is exchanged for a new pair
    usedAt: {
      type: Date,
      default: null,
    },
    // MongoDB deletes the document automatically once this date passes
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 },
    },
  },
  { timestamps: true }
);

const RefreshToken = mongoose.model("RefreshToken", refreshTokenSchema);

export default RefreshToken;
