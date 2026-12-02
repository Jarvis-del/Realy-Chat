import express from "express";
import {
  addGroupMember,
  createGroup,
  getGroupMessages,
  deleteGroup,
  getGroupUnreadCounts,
  getMyGroups,
  markGroupRead,
  makeGroupAdmin,
  removeGroupAdmin,
  reactToGroupMessage,
  removeGroupMember,
  sendGroupMessage,
} from "../controllers/group.controller.js";
import { protectRoute } from "../middleware/auth.middleware.js";
import { arcjetProtection } from "../middleware/arcjet.middleware.js";

const router = express.Router();

router.use(arcjetProtection, protectRoute);

router.post("/", createGroup);
router.get("/", getMyGroups);
router.get("/unread", getGroupUnreadCounts);
router.delete("/:id", deleteGroup);
router.get("/:id/messages", getGroupMessages);
router.post("/:id/send", sendGroupMessage);
router.patch("/:id/read", markGroupRead);
router.patch("/:id/messages/:messageId/react", reactToGroupMessage);
router.post("/:id/members", addGroupMember);
router.delete("/:id/members/:memberId", removeGroupMember);
router.post("/:id/admins/:memberId", makeGroupAdmin);
router.delete("/:id/admins/:memberId", removeGroupAdmin);

export default router;
