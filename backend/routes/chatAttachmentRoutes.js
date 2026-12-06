
import express from "express";

import protect from "../middleware/authmiddleware.js";
import verifyConversationParticipant from "../middleware/chatAccessMiddleware.js";

import upload, {
    validateChatFileSignature,
} from "../middleware/uploadMiddleware.js";

import {
    uploadChatAttachment,
} from "../controllers/chatAttachmentController.js";

import {
    downloadChatAttachment,
} from "../controllers/chatAttachmentDownloadController.js";

const router = express.Router();

router.post(
    "/:conversationId/attachments",
    protect,
    verifyConversationParticipant,
    upload.single("file"),
    validateChatFileSignature,
    uploadChatAttachment
);

router.get(
    "/attachments/:filename",
    protect,
    downloadChatAttachment
);

export default router;
