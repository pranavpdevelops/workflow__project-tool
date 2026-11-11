
import express from "express";

import {
    createOrGetConversation,
    getMyConversations,
    getConversationMessages,
    sendMessage,
    getAvailableAdmins,
    deleteMessage,
    clearChat,
} from "../controllers/chatController.js";

import protect from "../middleware/authmiddleware.js";

const router = express.Router();

router.use(protect);

// Employee: get active Admin contacts
router.get("/admins", getAvailableAdmins);

// Create or retrieve private conversation
router.post("/conversations", createOrGetConversation);

// Get logged-in user's conversations
router.get("/conversations", getMyConversations);

// Get conversation messages
router.get(
    "/conversations/:conversationId/messages",
    getConversationMessages
);

// Send message
router.post(
    "/conversations/:conversationId/messages",
    sendMessage
);

// Delete one message for everyone
router.delete(
    "/conversations/:conversationId/messages/:messageId",
    deleteMessage
);

// Clear complete chat history for both participants
router.delete(
    "/conversations/:conversationId/clear",
    clearChat
);

export default router;
