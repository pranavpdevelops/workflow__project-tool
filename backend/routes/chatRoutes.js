
import express from "express";

import {
    createOrGetConversation,
    getMyConversations,
    getConversationMessages,
    sendMessage,
} from "../controllers/chatController.js";

import protect from "../middleware/authmiddleware.js";

const router = express.Router();

router.use(protect);

router.post("/conversations", createOrGetConversation);
router.get("/conversations", getMyConversations);
router.get("/conversations/:conversationId/messages", getConversationMessages);
router.post("/conversations/:conversationId/messages", sendMessage);

export default router;
