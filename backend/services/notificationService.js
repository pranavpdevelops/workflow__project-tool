
import Notification from "../models/Notification.js";
import User from "../models/User.js";
import { sendNotificationEmail } from "./emailService.js";

// Create one notification, send email and emit real-time event
export const createNotification = async ({
    recipient,
    sender = null,
    type = "system",
    title,
    message,
    relatedTask = null,
    relatedProject = null,
    link = "",
}) => {
    try {
        // Save notification in MongoDB
        const notification = await Notification.create({
            recipient,
            sender,
            type,
            title,
            message,
            relatedTask,
            relatedProject,
            link,
        });

        // Send real-time notification through Socket.IO
        try {
            const io = globalThis.workflowIO;

            if (io) {
                io.to(`user:${recipient}`).emit(
                    "new_notification",
                    notification
                );
            }
        } catch (socketError) {
            console.error(
                "Socket notification failed:",
                socketError.message
            );
        }

        // Send email notification
        try {
            const user = await User.findById(recipient).select(
                "name email isActive"
            );

            if (user?.email && user.isActive) {
                await sendNotificationEmail({
                    to: user.email,
                    name: user.name,
                    title: notification.title,
                    message: notification.message,
                    link: notification.link,
                });
            }
        } catch (emailError) {
            console.error(
                "Notification email failed:",
                emailError.message
            );
        }

        return notification;
    } catch (error) {
        console.error(
            "Notification creation failed:",
            error.message
        );

        throw error;
    }
};

// Create notifications for multiple users
export const createBulkNotifications = async (notifications) => {
    try {
        const createdNotifications = [];

        for (const notificationData of notifications) {
            const notification = await createNotification(
                notificationData
            );

            createdNotifications.push(notification);
        }

        return createdNotifications;
    } catch (error) {
        console.error(
            "Bulk notification creation failed:",
            error.message
        );

        throw error;
    }
};

// Notify all active administrators
export const notifyAdmins = async ({
    sender = null,
    type = "system",
    title,
    message,
    relatedTask = null,
    relatedProject = null,
    link = "",
}) => {
    try {
        const admins = await User.find({
            role: "admin",
            isActive: true,
        }).select("_id");

        const notifications = [];

        for (const admin of admins) {
            const notification = await createNotification({
                recipient: admin._id,
                sender,
                type,
                title,
                message,
                relatedTask,
                relatedProject,
                link,
            });

            notifications.push(notification);
        }

        return notifications;
    } catch (error) {
        console.error(
            "Admin notification failed:",
            error.message
        );

        throw error;
    }
};
