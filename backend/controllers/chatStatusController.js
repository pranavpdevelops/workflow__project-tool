
import mongoose from "mongoose";

import Message from "../models/Message.js";
import Conversation from "../models/Conversation.js";

// ========================================
// MARK CONVERSATION MESSAGES AS READ
// ========================================

export const markConversationAsRead = async (
    req,
    res,
    next
) => {
    try {
        const { conversationId } = req.params;

        if (
            typeof conversationId !== "string" ||
            !/^[a-f\d]{24}$/i.test(conversationId) ||
            !mongoose.Types.ObjectId.isValid(conversationId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation ID",
            });
        }

        // Verify that the authenticated user belongs to this conversation.
        const conversation = await Conversation.findOne({
            _id: conversationId,
            participants: req.user._id,
            isActive: true,
        }).select("_id");

        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found",
            });
        }

        const readAt = new Date();

        // Atomically mark only unread messages received by this user.
        const result = await Message.updateMany(
            {
                conversation: conversation._id,
                receiver: req.user._id,
                isRead: false,
                isDeleted: false,
            },
            {
                $set: {
                    isRead: true,
                    readAt,
                },
            }
        );

        const readCount = result.modifiedCount || 0;

        // Notify both conversation participants.
        if (readCount > 0) {
            const io = req.app.get("io");

            if (io) {
                io.to(`conversation:${conversationId}`).emit(
                    "messages_read",
                    {
                        conversationId,
                        readerId: req.user._id.toString(),
                        readAt,
                    }
                );
            }
        }

        return res.status(200).json({
            success: true,
            message: "Messages marked as read",
            data: {
                conversationId,
                readCount,
                readAt,
            },
        });
    } catch (error) {
        next(error);
    }
};

// ========================================
// GET TOTAL UNREAD MESSAGE COUNT
// ========================================

export const getUnreadMessageCount = async (
    req,
    res,
    next
) => {
    try {
        const unreadCount = await Message.countDocuments({
            receiver: req.user._id,
            isRead: false,
            isDeleted: false,
        });

        return res.status(200).json({
            success: true,
            unreadCount,
        });
    } catch (error) {
        next(error);
    }
};
