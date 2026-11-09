
import mongoose from "mongoose";
import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import User from "../models/User.js";
import { createActivity } from "../services/activityService.js";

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
                // Another request may have created the conversation simultaneously
                if (createError.code !== 11000) throw createError;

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

        const messages = await Message.find({
            conversation: conversationId,
            isDeleted: false,
        })
            .populate("sender", "name email role")
            .populate("receiver", "name email role")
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

// Send a message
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

        // Send the message to users currently connected to this conversation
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
