
import fs from "fs/promises";
import path from "path";

import Message from "../models/Message.js";
import User from "../models/User.js";
import { createActivity } from "../services/activityService.js";

// ========================================
// HELPERS
// ========================================

// Safely remove an uploaded file if saving fails.
const removeUploadedFile = async (filename) => {
    if (!filename) return;

    try {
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
            return;
        }

        await fs.unlink(filePath);
    } catch (error) {
        if (error.code !== "ENOENT") {
            console.error(
                "Uploaded file cleanup failed:",
                error.message
            );
        }
    }
};

// Activity logging should not fail the upload response.
const logAttachmentActivity = async (data) => {
    try {
        await createActivity(data);
    } catch (error) {
        console.error(
            "Attachment activity logging failed:",
            error.message
        );
    }
};

// ========================================
// UPLOAD CHAT ATTACHMENT
// ========================================

export const uploadChatAttachment = async (req, res, next) => {
    let uploadedFileSaved = false;

    try {
        // Check whether a file was uploaded.
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please select a file to upload",
            });
        }

        const conversation = req.conversation;

        // Verify conversation middleware supplied a valid conversation.
        if (
            !conversation ||
            !conversation.participants ||
            conversation.participants.length !== 2
        ) {
            await removeUploadedFile(req.file.filename);

            return res.status(400).json({
                success: false,
                message: "Invalid conversation",
            });
        }

        // Find the other participant.
        const receiverId = conversation.participants.find(
            (participant) =>
                participant.toString() !== req.user._id.toString()
        );

        if (!receiverId) {
            await removeUploadedFile(req.file.filename);

            return res.status(400).json({
                success: false,
                message: "Conversation receiver not found",
            });
        }

        // Receiver must still be active.
        const receiver = await User.findOne({
            _id: receiverId,
            isActive: true,
        }).select("_id");

        if (!receiver) {
            await removeUploadedFile(req.file.filename);

            return res.status(404).json({
                success: false,
                message: "Conversation receiver not found or inactive",
            });
        }

        // Determine message type.
        const isImage = req.file.mimetype.startsWith("image/");

        // Build attachment information.
        const attachment = {
            url: `/uploads/chat/${req.file.filename}`,
            originalName: path.basename(req.file.originalname),
            mimeType: req.file.mimetype,
            size: req.file.size,
        };

        // Create the attachment message.
        const message = await Message.create({
            conversation: conversation._id,
            sender: req.user._id,
            receiver: receiver._id,
            type: isImage ? "image" : "file",
            content: "",
            attachments: [attachment],
        });

        uploadedFileSaved = true;

        // Update conversation's latest message.
        conversation.lastMessage = message._id;
        conversation.lastMessageAt = message.createdAt;

        await conversation.save();

        // Populate sender and receiver details.
        const populatedMessage = await Message.findById(message._id)
            .populate("sender", "name email role")
            .populate("receiver", "name email role");

        // Notify both participants in real time.
        const io = req.app.get("io");

        if (io) {
            io.to(`conversation:${conversation._id}`).emit(
                "new_message",
                populatedMessage
            );
        }

        // Record activity safely.
        await logAttachmentActivity({
            user: req.user._id,
            action: "other",
            description: "Uploaded a chat attachment",
            entityType: "Message",
            entityId: message._id,
            ipAddress: req.ip,
        });

        return res.status(201).json({
            success: true,
            message: "Attachment sent successfully",
            data: populatedMessage,
        });
    } catch (error) {
        // If message creation failed, remove the uploaded file.
        if (req.file && !uploadedFileSaved) {
            await removeUploadedFile(req.file.filename);
        }

        next(error);
    }
};
