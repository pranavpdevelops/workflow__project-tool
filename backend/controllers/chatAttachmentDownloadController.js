
import fs from "fs";
import path from "path";

import Message from "../models/Message.js";
import Conversation from "../models/Conversation.js";

export const downloadChatAttachment = async (req, res, next) => {
    try {
        const { filename } = req.params;

        // Prevent directory traversal
        if (!filename || path.basename(filename) !== filename) {
            return res.status(400).json({
                success: false,
                message: "Invalid attachment filename",
            });
        }

        // Find the message containing this attachment
        const attachmentUrl = `/uploads/chat/${filename}`;

        const message = await Message.findOne({
            "attachments.url": attachmentUrl,
            isDeleted: false,
        });

        if (!message) {
            return res.status(404).json({
                success: false,
                message: "Attachment not found",
            });
        }

        // Verify that the conversation is active
        // and the logged-in user is a participant
        const conversation = await Conversation.findOne({
            _id: message.conversation,
            participants: req.user._id,
            isActive: true,
        });

        if (!conversation) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to access this attachment",
            });
        }

        // Get the attachment from the backend uploads folder
        const filePath = path.join(
            process.cwd(),
            "uploads",
            "chat",
            filename
        );

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({
                success: false,
                message: "Attachment file does not exist",
            });
        }

        const attachment = message.attachments.find(
            (item) => item.url === attachmentUrl
        );

        // Download using the original filename
        return res.download(
            filePath,
            attachment.originalName || filename
        );

    } catch (error) {
        next(error);
    }
};
