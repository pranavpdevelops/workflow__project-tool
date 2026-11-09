
import express from "express";

import protect from "../middleware/authmiddleware.js";
import verifyConversationParticipant from "../middleware/chatAccessMiddleware.js";
import upload from "../middleware/uploadMiddleware.js";

import {
    uploadChatAttachment,
} from "../controllers/chatAttachmentController.js";

const router = express.Router();

router.post(
    "/:conversationId/attachments",
    protect,
    verifyConversationParticipant,
    upload.single("file"),
    uploadChatAttachment
);

export default router;
