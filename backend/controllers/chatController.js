
import mongoose from "mongoose";
import fs from "fs/promises";
import path from "path";

import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import User from "../models/User.js";
import { createActivity } from "../services/activityService.js";

// ========================================
// HELPERS
// ========================================

const isValidObjectId = (value) => {
    return (
        typeof value === "string" &&
        /^[a-f\d]{24}$/i.test(value) &&
        mongoose.Types.ObjectId.isValid(value)
    );
};

// Generate a consistent key for two participants.
const getParticipantKey = (userId1, userId2) => {
    return [userId1.toString(), userId2.toString()]
        .sort()
        .join("_");
};

// Safely record activity without failing the main operation.
const logChatActivity = async (activityData) => {
    try {
        await createActivity(activityData);
    } catch (error) {
        console.error(
            "Chat activity logging failed:",
            error.message
        );
    }
};

// Emit Socket.IO events to a conversation room.
const emitConversationEvent = (
    req,
    conversationId,
    event,
    data
) => {
    try {
        const io = req.app.get("io");

        if (io) {
            io.to(`conversation:${conversationId}`).emit(
                event,
                data
            );
        }
    } catch (error) {
        console.error(
            "Chat socket event failed:",
            error.message
        );
    }
};

// ========================================
// SECURE CHAT ATTACHMENT DELETION
// ========================================

const deleteUploadedFiles = async (attachments = []) => {
    const uploadDirectory = path.resolve(
        process.cwd(),
        "uploads",
        "chat"
    );

    const allowedFilenamePattern =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp|pdf|txt|doc|docx|xls|xlsx)$/i;

    for (const attachment of attachments) {
        try {
            const attachmentUrl = String(
                attachment?.url || ""
            );

            const requiredPrefix = "/uploads/chat/";

            if (!attachmentUrl.startsWith(requiredPrefix)) {
                console.warn(
                    "Skipped attachment with invalid URL"
                );
                continue;
            }

            const filename = attachmentUrl
                .slice(requiredPrefix.length)
                .split("?")[0]
                .split("#")[0];

            if (
                !filename ||
                filename.includes("/") ||
                filename.includes("\\") ||
                !allowedFilenamePattern.test(filename)
            ) {
                console.warn(
                    "Skipped attachment with invalid filename"
                );
                continue;
            }

            const filePath = path.resolve(
                uploadDirectory,
                filename
            );

            if (
                path.dirname(filePath) !== uploadDirectory
            ) {
                console.warn(
                    "Skipped attachment outside upload directory"
                );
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

// ========================================
// FIND USER CONVERSATION
// ========================================

const findUserConversation = async (
    conversationId,
    userId
) => {
    return Conversation.findOne({
        _id: conversationId,
        participants: userId,
        isActive: true,
    });
};

// ========================================
// CREATE OR GET CONVERSATION
// ========================================

export const createOrGetConversation = async (
    req,
    res,
    next
) => {
    try {
        const { otherUserId } = req.body;

        if (!isValidObjectId(otherUserId)) {
            return res.status(400).json({
                success: false,
                message: "Valid otherUserId is required",
            });
        }

        if (
            otherUserId.toString() ===
            req.user._id.toString()
        ) {
            return res.status(400).json({
                success: false,
                message: "You cannot create a conversation with yourself",
            });
        }

        const otherUser = await User.findOne({
            _id: otherUserId,
            isActive: true,
        }).select("_id name email role");

        if (!otherUser) {
            return res.status(404).json({
                success: false,
                message: "User not found or inactive",
            });
        }

        // Only Admin <-> Employee conversations are allowed.
        const validPair =
            (req.user.role === "admin" &&
                otherUser.role === "employee") ||
            (req.user.role === "employee" &&
                otherUser.role === "admin");

        if (!validPair) {
            return res.status(403).json({
                success: false,
                message: "Chat is only available between Admin and Employee",
            });
        }

        const participantKey = getParticipantKey(
            req.user._id,
            otherUser._id
        );

        const participants = [
            req.user._id.toString(),
            otherUser._id.toString(),
        ].sort();

        // Find an existing conversation.
        let conversation = await Conversation.findOne({
            participants: {
                $all: participants,
                $size: 2,
            },
            conversationType: "admin-employee",
        });

        if (!conversation) {
            try {
                conversation = await Conversation.create({
                    participants,
                    participantKey,
                    conversationType: "admin-employee",
                    isActive: true,
                });
            } catch (error) {
                if (error.code !== 11000) {
                    throw error;
                }

                // Another request may have created it simultaneously.
                conversation = await Conversation.findOne({
                    participantKey,
                    conversationType: "admin-employee",
                });

                if (!conversation) {
                    throw error;
                }
            }
        } else if (!conversation.participantKey) {
            // Backfill the key for an older conversation.
            conversation.participantKey = participantKey;

            try {
                await conversation.save();
            } catch (error) {
                if (error.code !== 11000) {
                    throw error;
                }

                // Re-fetch the conversation after a duplicate-key race.
                conversation = await Conversation.findOne({
                    participantKey,
                    conversationType: "admin-employee",
                });

                if (!conversation) {
                    throw error;
                }
            }
        }

        if (!conversation || !conversation.isActive) {
            return res.status(403).json({
                success: false,
                message: "This conversation is inactive",
            });
        }

        await conversation.populate(
            "participants",
            "name email role"
        );

        return res.status(200).json({
            success: true,
            message: "Conversation ready",
            conversation,
        });
    } catch (error) {
        next(error);
    }
};

// ========================================
// GET AVAILABLE ADMINS
// ========================================

export const getAvailableAdmins = async (
    req,
    res,
    next
) => {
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
            .sort({ name: 1 })
            .lean();

        return res.status(200).json({
            success: true,
            count: admins.length,
            admins,
        });
    } catch (error) {
        next(error);
    }
};

// ========================================
// GET MY CONVERSATIONS
// ========================================

export const getMyConversations = async (
    req,
    res,
    next
) => {
    try {
        const conversations = await Conversation.find({
            participants: req.user._id,
            isActive: true,
        })
            .populate("participants", "name email role")
            .populate("lastMessage")
            .sort({
                lastMessageAt: -1,
                updatedAt: -1,
            });

        return res.status(200).json({
            success: true,
            count: conversations.length,
            conversations,
        });
    } catch (error) {
        next(error);
    }
};

// ========================================
// GET CONVERSATION MESSAGES
// ========================================

export const getConversationMessages = async (
    req,
    res,
    next
) => {
    try {
        const { conversationId } = req.params;

        if (!isValidObjectId(conversationId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation ID",
            });
        }

        const conversation = await findUserConversation(
            conversationId,
            req.user._id
        );

        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found",
            });
        }

        const rawLimit = req.query.limit;

        let limit = 30;

        if (rawLimit !== undefined) {
            if (
                typeof rawLimit !== "string" ||
                !/^\d+$/.test(rawLimit)
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid message limit",
                });
            }

            const parsedLimit = Number(rawLimit);

            if (!Number.isSafeInteger(parsedLimit)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid message limit",
                });
            }

            limit = Math.min(
                Math.max(parsedLimit, 1),
                100
            );
        }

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
            .sort({ createdAt: -1, _id: -1 })
            .limit(limit);

        return res.status(200).json({
            success: true,
            count: messages.length,
            messages: messages.reverse(),
        });
    } catch (error) {
        next(error);
    }
};

// ========================================
// SEND TEXT MESSAGE
// ========================================

export const sendMessage = async (
    req,
    res,
    next
) => {
    try {
        const { conversationId } = req.params;
        const { content } = req.body;

        if (!isValidObjectId(conversationId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation ID",
            });
        }

        if (
            typeof content !== "string" ||
            !content.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Message content is required",
            });
        }

        const trimmedContent = content.trim();

        if (trimmedContent.length > 5000) {
            return res.status(400).json({
                success: false,
                message: "Message cannot exceed 5000 characters",
            });
        }

        const conversation = await findUserConversation(
            conversationId,
            req.user._id
        );

        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found",
            });
        }

        const receiverId = conversation.participants.find(
            (participant) =>
                participant.toString() !==
                req.user._id.toString()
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
            content: trimmedContent,
            type: "text",
        });

        conversation.lastMessage = message._id;
        conversation.lastMessageAt = message.createdAt;

        await conversation.save();

        const populatedMessage = await Message.findById(
            message._id
        )
            .populate("sender", "name email role")
            .populate("receiver", "name email role");

        if (!populatedMessage) {
            return res.status(500).json({
                success: false,
                message: "Message was saved but could not be retrieved",
            });
        }

        emitConversationEvent(
            req,
            conversation._id,
            "new_message",
            populatedMessage
        );

        await logChatActivity({
            user: req.user._id,
            action: "other",
            description: "Sent a chat message",
            entityType: "Message",
            entityId: message._id,
            ipAddress: req.ip,
        });

        return res.status(201).json({
            success: true,
            message: "Message sent successfully",
            data: populatedMessage,
        });
    } catch (error) {
        next(error);
    }
};

// ========================================
// DELETE ONE MESSAGE FOR EVERYONE
// ========================================

export const deleteMessage = async (
    req,
    res,
    next
) => {
    try {
        const { conversationId, messageId } = req.params;

        if (
            !isValidObjectId(conversationId) ||
            !isValidObjectId(messageId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation or message ID",
            });
        }

        const conversation = await findUserConversation(
            conversationId,
            req.user._id
        );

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

        // Users can delete only their own messages.
        if (
            message.sender.toString() !==
            req.user._id.toString()
        ) {
            return res.status(403).json({
                success: false,
                message: "You can only delete your own messages",
            });
        }

        const attachments = [
            ...(message.attachments || []),
        ];

        message.isDeleted = true;
        message.deletedAt = new Date();
        message.deletedBy = req.user._id;
        message.deletionType = "message";
        message.content = "";
        message.attachments = [];

        await message.save();

        // Delete physical files after the database update.
        await deleteUploadedFiles(attachments);

        // Update conversation preview if this was the latest message.
        if (
            conversation.lastMessage?.toString() ===
            message._id.toString()
        ) {
            const latestMessage = await Message.findOne({
                conversation: conversationId,
                isDeleted: false,
            })
                .sort({ createdAt: -1, _id: -1 })
                .select("_id createdAt");

            conversation.lastMessage =
                latestMessage?._id || null;

            conversation.lastMessageAt =
                latestMessage?.createdAt || null;

            await conversation.save();
        }

        const deletedMessage = await Message.findById(
            message._id
        )
            .populate("sender", "name email role")
            .populate("receiver", "name email role")
            .populate("deletedBy", "name role");

        emitConversationEvent(
            req,
            conversationId,
            "message_deleted",
            {
                conversationId,
                message: deletedMessage,
            }
        );

        await logChatActivity({
            user: req.user._id,
            action: "other",
            description: "Deleted a chat message",
            entityType: "Message",
            entityId: message._id,
            ipAddress: req.ip,
        });

        return res.status(200).json({
            success: true,
            message: "Message deleted for everyone",
            data: deletedMessage,
        });
    } catch (error) {
        next(error);
    }
};

// ========================================
// CLEAR CHAT FOR BOTH PARTICIPANTS
// ========================================

export const clearChat = async (
    req,
    res,
    next
) => {
    try {
        const { conversationId } = req.params;

        if (!isValidObjectId(conversationId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation ID",
            });
        }

        const conversation = await findUserConversation(
            conversationId,
            req.user._id
        );

        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found",
            });
        }

        // Collect attachment references before clearing messages.
        const existingMessages = await Message.find({
            conversation: conversationId,
        }).select("attachments");

        const attachments = existingMessages.flatMap(
            (message) => message.attachments || []
        );

        const clearedAt = new Date();

        // Clear all messages, including previously deleted ones.
        await Message.updateMany(
            {
                conversation: conversationId,
            },
            {
                $set: {
                    isDeleted: true,
                    deletedAt: clearedAt,
                    deletedBy: req.user._id,
                    deletionType: "clear-chat",
                    content: "",
                    attachments: [],
                },
            }
        );

        // Reset conversation preview.
        conversation.lastMessage = null;
        conversation.lastMessageAt = null;

        await conversation.save();

        // Notify both participants.
        emitConversationEvent(
            req,
            conversationId,
            "chat_cleared",
            {
                conversationId,
                clearedBy: req.user._id.toString(),
            }
        );

        // Remove physical attachment files.
        await deleteUploadedFiles(attachments);

        await logChatActivity({
            user: req.user._id,
            action: "other",
            description: "Cleared a private chat conversation",
            entityType: "Conversation",
            entityId: conversation._id,
            ipAddress: req.ip,
        });

        return res.status(200).json({
            success: true,
            message: "Chat history cleared successfully for both participants",
        });
    } catch (error) {
        next(error);
    }
};
