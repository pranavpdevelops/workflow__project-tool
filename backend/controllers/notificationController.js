
import mongoose from "mongoose";
import Notification from "../models/Notification.js";

// ========================================
// AUTHENTICATED USER VALIDATION
// ========================================

const isValidUserId = (userId) => {
    return mongoose.isValidObjectId(userId);
};

// ========================================
// GET LOGGED-IN USER'S NOTIFICATIONS
// ========================================

export const getNotifications = async (req, res, next) => {
    try {
        const userId = req.user?._id;

        if (!isValidUserId(userId)) {
            return res.status(401).json({
                success: false,
                message: "Invalid authenticated user",
            });
        }

        const notifications = await Notification.find({
            recipient: userId,
        })
            .populate("sender", "name email")
            .populate("relatedTask", "title status")
            .populate("relatedProject", "name projectCode")
            .sort({ createdAt: -1 })
            .limit(100)
            .lean();

        const unreadCount = await Notification.countDocuments({
            recipient: userId,
            isRead: false,
        });

        return res.status(200).json({
            success: true,
            count: notifications.length,
            unreadCount,
            notifications,
        });
    } catch (error) {
        next(error);
    }
};

// ========================================
// GET UNREAD NOTIFICATION COUNT
// ========================================

export const getUnreadCount = async (req, res, next) => {
    try {
        const userId = req.user?._id;

        if (!isValidUserId(userId)) {
            return res.status(401).json({
                success: false,
                message: "Invalid authenticated user",
            });
        }

        const unreadCount = await Notification.countDocuments({
            recipient: userId,
            isRead: false,
        });

        return res.status(200).json({
            success: true,
            unreadCount,
        });
    } catch (error) {
        next(error);
    }
};

// ========================================
// MARK ONE NOTIFICATION AS READ
// ========================================

export const markNotificationAsRead = async (
    req,
    res,
    next
) => {
    try {
        const userId = req.user?._id;
        const { id } = req.params;

        if (!isValidUserId(userId)) {
            return res.status(401).json({
                success: false,
                message: "Invalid authenticated user",
            });
        }

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid notification ID",
            });
        }

        const notification = await Notification.findOneAndUpdate(
            {
                _id: id,
                recipient: userId,
            },
            {
                $set: {
                    isRead: true,
                    readAt: new Date(),
                },
            },
            {
                new: true,
                runValidators: true,
            }
        );

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Notification marked as read",
            notification,
        });
    } catch (error) {
        next(error);
    }
};

// ========================================
// MARK ALL NOTIFICATIONS AS READ
// ========================================

export const markAllNotificationsAsRead = async (
    req,
    res,
    next
) => {
    try {
        const userId = req.user?._id;

        if (!isValidUserId(userId)) {
            return res.status(401).json({
                success: false,
                message: "Invalid authenticated user",
            });
        }

        const readAt = new Date();

        const result = await Notification.updateMany(
            {
                recipient: userId,
                isRead: false,
            },
            {
                $set: {
                    isRead: true,
                    readAt,
                },
            }
        );

        return res.status(200).json({
            success: true,
            message: "All notifications marked as read",
            modifiedCount: result.modifiedCount,
        });
    } catch (error) {
        next(error);
    }
};

// ========================================
// DELETE ONE NOTIFICATION
// ========================================

export const deleteNotification = async (
    req,
    res,
    next
) => {
    try {
        const userId = req.user?._id;
        const { id } = req.params;

        if (!isValidUserId(userId)) {
            return res.status(401).json({
                success: false,
                message: "Invalid authenticated user",
            });
        }

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid notification ID",
            });
        }

        const notification = await Notification.findOneAndDelete({
            _id: id,
            recipient: userId,
        });

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Notification deleted successfully",
        });
    } catch (error) {
        next(error);
    }
};
