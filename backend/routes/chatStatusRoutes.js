
import express from "express";

import protect from "../middleware/authmiddleware.js";

import {
    markConversationAsRead,
    getUnreadMessageCount,
} from "../controllers/chatStatusController.js";

const router = express.Router();

router.use(protect);

// Get unread message count
router.get("/unread-count", getUnreadMessageCount);

// Mark conversation messages as read
router.patch(
    "/conversations/:conversationId/read",
    markConversationAsRead
);

export default router;
