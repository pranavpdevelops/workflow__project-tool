
import mongoose from "mongoose";
import fs from "fs/promises";
import path from "path";

import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import User from "../models/User.js";
import { createActivity } from "../services/activityService.js";

// Safely delete uploaded chat attachments from server storage
const deleteUploadedFiles = async (attachments = []) => {
    const uploadDirectory = path.resolve(
        process.cwd(),
        "uploads",
        "chat"
    );

    for (const attachment of attachments) {
        try {
            const filename = path.basename(
                String(attachment.url || "").split("?")[0]
            );

            if (!filename) continue;

            const filePath = path.resolve(
                uploadDirectory,
                filename
            );

            // Prevent deleting files outside uploads/chat
            if (path.dirname(filePath) !== uploadDirectory) {
                continue;
            }

            await fs.unlink(filePath);
        } catch (error) {
            if (error.code !== "ENOENT") {
                console.error(
                    "Chat attachment deletion failed:",
                    error.message
                );
            }
        }
    }
};

// Create or retrieve a private Admin-Employee conversation
export const createOrGetConversation = async (req, res, next) => {
    try {
        const { otherUserId } = req.body;

        if (!mongoose.Types.ObjectId.isValid(otherUserId)) {
            return res.status(400).json({
                success: false,
                message: "Valid otherUserId is required",
            });
        }

        if (otherUserId === req.user._id.toString()) {
            return res.status(400).json({
                success: false,
                message: "You cannot create a conversation with yourself",
            });
        }

        const otherUser = await User.findOne({
            _id: otherUserId,
            isActive: true,
        });

        if (!otherUser) {
            return res.status(404).json({
                success: false,
                message: "User not found or inactive",
            });
        }

        const validPair =
            (req.user.role === "admin" && otherUser.role === "employee") ||
            (req.user.role === "employee" && otherUser.role === "admin");

        if (!validPair) {
            return res.status(403).json({
                success: false,
                message: "Chat is only available between Admin and Employee",
            });
        }

        // Sort IDs so both users find the same conversation
        const participants = [req.user._id, otherUser._id]
            .map((id) => id.toString())
            .sort();

        let conversation = await Conversation.findOne({
            participants: { $all: participants, $size: 2 },
            conversationType: "admin-employee",
        }).populate("participants", "name email role");

        if (!conversation) {
            try {
                conversation = await Conversation.create({
                    participants,
                    conversationType: "admin-employee",
                    isActive: true,
                });

                conversation = await Conversation.findById(conversation._id)
                    .populate("participants", "name email role");
            } catch (createError) {
                // Another request may have created it simultaneously
                if (createError.code !== 11000) {
                    throw createError;
                }

                conversation = await Conversation.findOne({
                    participants: { $all: participants, $size: 2 },
                    conversationType: "admin-employee",
                }).populate("participants", "name email role");
            }
        }

        res.status(200).json({
            success: true,
            message: "Conversation ready",
            conversation,
        });
    } catch (error) {
        next(error);
    }
};

// Get active Admin contacts for the logged-in Employee
export const getAvailableAdmins = async (req, res, next) => {
    try {
        if (req.user.role !== "employee") {
            return res.status(403).json({
                success: false,
                message: "Only employees can access Admin contacts",
            });
        }

        const admins = await User.find({
            role: "admin",
            isActive: true,
        })
            .select("_id name email role")
            .sort({ name: 1 });

        res.status(200).json({
            success: true,
            count: admins.length,
            admins,
        });
    } catch (error) {
        next(error);
    }
};

// Get conversations belonging to the logged-in user
export const getMyConversations = async (req, res, next) => {
    try {
        const conversations = await Conversation.find({
            participants: req.user._id,
            isActive: true,
        })
            .populate("participants", "name email role")
            .populate("lastMessage")
            .sort({ lastMessageAt: -1, updatedAt: -1 });

        res.status(200).json({
            success: true,
            count: conversations.length,
            conversations,
        });
    } catch (error) {
        next(error);
    }
};

// Get messages in a conversation
export const getConversationMessages = async (req, res, next) => {
    try {
        const { conversationId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(conversationId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation ID",
            });
        }

        const conversation = await Conversation.findOne({
            _id: conversationId,
            participants: req.user._id,
            isActive: true,
        });

        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found",
            });
        }

        const limit = Math.min(
            Math.max(parseInt(req.query.limit) || 30, 1),
            100
        );

        // Show individual deleted messages as placeholders.
        // Hide messages deleted through Clear Chat.
        const messages = await Message.find({
            conversation: conversationId,
            $or: [
                { isDeleted: false },
                {
                    isDeleted: true,
                    deletionType: "message",
                },
            ],
        })
            .populate("sender", "name email role")
            .populate("receiver", "name email role")
            .populate("deletedBy", "name role")
            .sort({ createdAt: -1 })
            .limit(limit);

        res.status(200).json({
            success: true,
            count: messages.length,
            messages: messages.reverse(),
        });
    } catch (error) {
        next(error);
    }
};

// Send a text message
export const sendMessage = async (req, res, next) => {
    try {
        const { conversationId } = req.params;
        const { content } = req.body;

        if (!mongoose.Types.ObjectId.isValid(conversationId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation ID",
            });
        }

        if (!content || !content.trim()) {
            return res.status(400).json({
                success: false,
                message: "Message content is required",
            });
        }

        if (content.trim().length > 5000) {
            return res.status(400).json({
                success: false,
                message: "Message cannot exceed 5000 characters",
            });
        }

        const conversation = await Conversation.findOne({
            _id: conversationId,
            participants: req.user._id,
            isActive: true,
        });

        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found",
            });
        }

        const receiverId = conversation.participants.find(
            (participant) =>
                participant.toString() !== req.user._id.toString()
        );

        if (!receiverId) {
            return res.status(400).json({
                success: false,
                message: "Conversation receiver not found",
            });
        }

        const message = await Message.create({
            conversation: conversation._id,
            sender: req.user._id,
            receiver: receiverId,
            content: content.trim(),
        });

        conversation.lastMessage = message._id;
        conversation.lastMessageAt = new Date();

        await conversation.save();

        const populatedMessage = await Message.findById(message._id)
            .populate("sender", "name email role")
            .populate("receiver", "name email role");

        const io = req.app.get("io");

        if (io) {
            io.to(`conversation:${conversation._id}`).emit(
                "new_message",
                populatedMessage
            );
        }

        await createActivity({
            user: req.user._id,
            action: "other",
            description: "Sent a chat message",
            entityType: "Message",
            entityId: message._id,
            ipAddress: req.ip,
        });

        res.status(201).json({
            success: true,
            message: "Message sent successfully",
            data: populatedMessage,
        });
    } catch (error) {
        next(error);
    }
};

// Delete one message for everyone
// Only the original sender can delete their message
export const deleteMessage = async (req, res, next) => {
    try {
        const { conversationId, messageId } = req.params;

        if (
            !mongoose.Types.ObjectId.isValid(conversationId) ||
            !mongoose.Types.ObjectId.isValid(messageId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation or message ID",
            });
        }

        const conversation = await Conversation.findOne({
            _id: conversationId,
            participants: req.user._id,
            isActive: true,
        });

        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found",
            });
        }

        const message = await Message.findOne({
            _id: messageId,
            conversation: conversationId,
            isDeleted: false,
        });

        if (!message) {
            return res.status(404).json({
                success: false,
                message: "Message not found or already deleted",
            });
        }

        if (message.sender.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: "You can only delete your own messages",
            });
        }

        const attachments = [...message.attachments];

        // Mark message as deleted
        message.isDeleted = true;
        message.deletedAt = new Date();
        message.deletedBy = req.user._id;
        message.deletionType = "message";

        // Remove original content and attachment references
        message.content = "";
        message.attachments = [];

        await message.save();

        // Remove physical uploaded images/files
        await deleteUploadedFiles(attachments);

        // If this was the latest message, find the previous active one
        if (
            conversation.lastMessage?.toString() === message._id.toString()
        ) {
            const latestMessage = await Message.findOne({
                conversation: conversationId,
                isDeleted: false,
            })
                .sort({ createdAt: -1 })
                .select("_id createdAt");

            conversation.lastMessage = latestMessage?._id || null;
            conversation.lastMessageAt = latestMessage?.createdAt || null;

            await conversation.save();
        }

        const deletedMessage = await Message.findById(message._id)
            .populate("sender", "name email role")
            .populate("receiver", "name email role")
            .populate("deletedBy", "name role");

        const io = req.app.get("io");

        if (io) {
            io.to(`conversation:${conversationId}`).emit(
                "message_deleted",
                {
                    conversationId,
                    message: deletedMessage,
                }
            );
        }

        await createActivity({
            user: req.user._id,
            action: "other",
            description: "Deleted a chat message",
            entityType: "Message",
            entityId: message._id,
            ipAddress: req.ip,
        });

        res.status(200).json({
            success: true,
            message: "Message deleted for everyone",
            data: deletedMessage,
        });
    } catch (error) {
        next(error);
    }
};

// Clear all chat history for both participants
// Conversation remains available for future messages
export const clearChat = async (req, res, next) => {
    try {
        const { conversationId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(conversationId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation ID",
            });
        }

        const conversation = await Conversation.findOne({
            _id: conversationId,
            participants: req.user._id,
            isActive: true,
        });

        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found",
            });
        }

        const existingMessages = await Message.find({
            conversation: conversationId,
        }).select("attachments");

        const attachments = existingMessages.flatMap(
            (message) => message.attachments || []
        );

        await Message.updateMany(
            { conversation: conversationId },
            {
                $set: {
                    isDeleted: true,
                    deletedAt: new Date(),
                    deletedBy: req.user._id,
                    deletionType: "clear-chat",
                    content: "",
                    attachments: [],
                },
            }
        );

        // Keep the conversation but reset its latest message
        conversation.lastMessage = null;
        conversation.lastMessageAt = null;

        await conversation.save();

        // Remove all uploaded files belonging to this conversation
        await deleteUploadedFiles(attachments);

        const io = req.app.get("io");

        if (io) {
            io.to(`conversation:${conversationId}`).emit(
                "chat_cleared",
                {
                    conversationId,
                    clearedBy: req.user._id.toString(),
                }
            );
        }

        await createActivity({
            user: req.user._id,
            action: "other",
            description: "Cleared a private chat conversation",
            entityType: "Conversation",
            entityId: conversation._id,
            ipAddress: req.ip,
        });

        res.status(200).json({
            success: true,
            message: "Chat history cleared successfully for both participants",
        });
    } catch (error) {
        next(error);
    }
};
