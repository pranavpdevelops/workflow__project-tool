
import express from "express";

import protect from "../middleware/authmiddleware.js";
import verifyConversationParticipant from "../middleware/chatAccessMiddleware.js";
import upload from "../middleware/uploadMiddleware.js";

import {
    uploadChatAttachment,
} from "../controllers/chatAttachmentController.js";

import {
    downloadChatAttachment,
} from "../controllers/chatAttachmentDownloadController.js";

const router = express.Router();

// Upload an attachment to a conversation
router.post(
    "/:conversationId/attachments",
    protect,
    verifyConversationParticipant,
    upload.single("file"),
    uploadChatAttachment
);

// Securely download an attachment
router.get(
    "/attachments/:filename",
    protect,
    downloadChatAttachment
);

export default router;
