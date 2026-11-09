
import mongoose from "mongoose";
import Message from "../models/Message.js";
import Conversation from "../models/Conversation.js";

// Mark received messages as read
export const markConversationAsRead = async (req, res, next) => {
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

        const readAt = new Date();

        const unreadMessages = await Message.find({
            conversation: conversationId,
            receiver: req.user._id,
            isRead: false,
            isDeleted: false,
        }).select("_id");

        const messageIds = unreadMessages.map((message) => message._id);

        if (messageIds.length > 0) {
            await Message.updateMany(
                {
                    _id: { $in: messageIds },
                },
                {
                    $set: {
                        isRead: true,
                        readAt,
                    },
                }
            );

            const io = req.app.get("io");

            if (io) {
                io.to(`conversation:${conversationId}`).emit("messages_read", {
                    conversationId,
                    readerId: req.user._id.toString(),
                    messageIds,
                    readAt,
                });
            }
        }

        return res.status(200).json({
            success: true,
            message: "Messages marked as read",
            data: {
                conversationId,
                readCount: messageIds.length,
                readAt,
            },
        });
    } catch (error) {
        next(error);
    }
};

// Get unread message count
export const getUnreadMessageCount = async (req, res, next) => {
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
