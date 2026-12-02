import mongoose from "mongoose";

// tracks, per member, how far they have read in each group. Unread count =
// group messages (from other people) newer than lastReadAt.
const groupReadSchema = new mongoose.Schema(
  {
    groupId: { type: mongoose.Schema.Types.ObjectId, ref: "Group", required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    lastReadAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: true }
);

groupReadSchema.index({ groupId: 1, userId: 1 }, { unique: true });

const GroupRead = mongoose.model("GroupRead", groupReadSchema);

export default GroupRead;
