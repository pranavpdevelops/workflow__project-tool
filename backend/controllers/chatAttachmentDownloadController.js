
import fs from "fs/promises";
import path from "path";

import Message from "../models/Message.js";
import Conversation from "../models/Conversation.js";

export const downloadChatAttachment = async (req, res, next) => {
    try {
        const { filename } = req.params;

        // Validate generated UUID filename.
        const validFilename =
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[a-z0-9]+$/i;

        if (
            typeof filename !== "string" ||
            !validFilename.test(filename) ||
            path.basename(filename) !== filename
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid attachment filename",
            });
        }

        const attachmentUrl = `/uploads/chat/${filename}`;

        // Find only attachments belonging to active messages.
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

        // Verify conversation ownership.
        const conversation = await Conversation.findOne({
            _id: message.conversation,
            participants: req.user._id,
            isActive: true,
        }).select("_id");

        if (!conversation) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to access this attachment",
            });
        }

        const attachment = message.attachments.find(
            (item) => item.url === attachmentUrl
        );

        if (!attachment) {
            return res.status(404).json({
                success: false,
                message: "Attachment record not found",
            });
        }

        // Resolve the upload directory and file path.
        const uploadDirectory = path.resolve(
            process.cwd(),
            "uploads",
            "chat"
        );

        const filePath = path.resolve(
            uploadDirectory,
            filename
        );

        if (path.dirname(filePath) !== uploadDirectory) {
            return res.status(400).json({
                success: false,
                message: "Invalid attachment path",
            });
        }

        // lstat checks the file itself instead of following a symbolic link.
        let fileStats;

        try {
            fileStats = await fs.lstat(filePath);
        } catch (error) {
            if (error.code === "ENOENT") {
                return res.status(404).json({
                    success: false,
                    message: "Attachment file does not exist",
                });
            }

            throw error;
        }

        if (!fileStats.isFile() || fileStats.isSymbolicLink()) {
            return res.status(404).json({
                success: false,
                message: "Attachment file not found",
            });
        }

        // Sanitize the download filename.
        const downloadName = path
            .basename(attachment.originalName || filename)
            .replace(/[\r\n"]/g, "_");

        // Prevent private attachments from being cached.
        res.setHeader("Cache-Control", "private, no-store");
        res.setHeader("X-Content-Type-Options", "nosniff");

        return res.download(
            filePath,
            downloadName,
            (error) => {
                if (error && !res.headersSent) {
                    next(error);
                }
            }
        );
    } catch (error) {
        next(error);
    }
};
