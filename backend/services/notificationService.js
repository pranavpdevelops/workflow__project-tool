
import mongoose from "mongoose";

import Notification from "../models/Notification.js";
import User from "../models/User.js";
import { sendNotificationEmail } from "./emailService.js";

// ========================================
// VALIDATION HELPERS
// ========================================

const createServiceError = (message, statusCode = 400) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

const validateObjectId = (value, fieldName) => {
    if (!mongoose.isValidObjectId(value)) {
        throw createServiceError(`Invalid ${fieldName}`);
    }
};

const validateNotificationData = ({
    recipient,
    sender,
    type,
    title,
    message,
    relatedTask,
    relatedProject,
    link,
}) => {
    validateObjectId(recipient, "recipient ID");

    if (sender !== null && sender !== undefined) {
        validateObjectId(sender, "sender ID");
    }

    if (relatedTask !== null && relatedTask !== undefined) {
        validateObjectId(relatedTask, "related task ID");
    }

    if (relatedProject !== null && relatedProject !== undefined) {
        validateObjectId(relatedProject, "related project ID");
    }

    if (typeof type !== "string" || !type.trim()) {
        throw createServiceError("Notification type is required");
    }

    if (
        typeof title !== "string" ||
        !title.trim() ||
        title.trim().length > 200
    ) {
        throw createServiceError(
            "Notification title is required and cannot exceed 200 characters"
        );
    }

    if (
        typeof message !== "string" ||
        !message.trim() ||
        message.trim().length > 5000
    ) {
        throw createServiceError(
            "Notification message is required and cannot exceed 5000 characters"
        );
    }

    if (
        link !== undefined &&
        link !== null &&
        (typeof link !== "string" || link.length > 500)
    ) {
        throw createServiceError("Invalid notification link");
    }
};

// ========================================
// CREATE SINGLE NOTIFICATION
// ========================================

export const createNotification = async ({
    recipient,
    sender = null,
    type = "system",
    title,
    message,
    relatedTask = null,
    relatedProject = null,
    link = "",
    includeEmailResult = false,
    sendEmail = true,
} = {}) => {
    try {
        validateNotificationData({
            recipient,
            sender,
            type,
            title,
            message,
            relatedTask,
            relatedProject,
            link,
        });

        // Confirm recipient exists and is active
        const user = await User.findById(recipient).select(
            "name email isActive"
        );

        if (!user) {
            throw createServiceError(
                "Notification recipient not found",
                404
            );
        }

        if (!user.isActive) {
            throw createServiceError(
                "Cannot notify an inactive user",
                400
            );
        }

        // Save notification in MongoDB first
        const notification = await Notification.create({
            recipient: user._id,
            sender,
            type: type.trim(),
            title: title.trim(),
            message: message.trim(),
            relatedTask,
            relatedProject,
            link: link?.trim() || "",
        });

        // ========================================
        // REAL-TIME SOCKET.IO NOTIFICATION
        // ========================================

        try {
            const io = globalThis.workflowIO;

            if (io) {
                io.to(`user:${user._id}`).emit(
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

        // ========================================
        // EMAIL NOTIFICATION
        // ========================================

        let emailResult = {
            success: false,
            error: sendEmail
                ? "Email was not attempted."
                : "Email intentionally skipped.",
        };

        if (sendEmail) {
            try {
                if (user.email) {
                    emailResult = await sendNotificationEmail({
                        to: user.email,
                        name: user.name,
                        title: notification.title,
                        message: notification.message,
                        link: notification.link,
                    });

                    if (!emailResult) {
                        emailResult = {
                            success: false,
                            error: "Email service returned no result.",
                        };
                    }
                } else {
                    emailResult = {
                        success: false,
                        error: "Recipient email is unavailable.",
                    };
                }
            } catch (emailError) {
                emailResult = {
                    success: false,
                    error: emailError.message,
                };

                console.error(
                    "Notification email failed:",
                    emailError.message
                );
            }
        }

        if (includeEmailResult) {
            return {
                notification,
                emailResult,
            };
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

// ========================================
// CREATE BULK NOTIFICATIONS
// ========================================

export const createBulkNotifications = async (notifications) => {
    try {
        if (!Array.isArray(notifications)) {
            throw createServiceError(
                "Notifications must be provided as an array"
            );
        }

        if (notifications.length === 0) {
            return [];
        }

        // Process notifications concurrently
        const results = await Promise.allSettled(
            notifications.map((notificationData) =>
                createNotification(notificationData)
            )
        );

        const createdNotifications = results
            .filter((result) => result.status === "fulfilled")
            .map((result) => result.value);

        const failures = results.filter(
            (result) => result.status === "rejected"
        );

        if (failures.length > 0) {
            console.error(
                `${failures.length} bulk notification(s) failed.`
            );

            throw failures[0].reason;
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

// ========================================
// NOTIFY ALL ACTIVE ADMINS
// ========================================

export const notifyAdmins = async ({
    sender = null,
    type = "system",
    title,
    message,
    relatedTask = null,
    relatedProject = null,
    link = "",
} = {}) => {
    try {
        if (sender !== null && sender !== undefined) {
            validateObjectId(sender, "sender ID");
        }

        // Find active administrators
        const admins = await User.find({
            role: "admin",
            isActive: true,
        }).select("_id");

        if (admins.length === 0) {
            return [];
        }

        // Create notifications concurrently
        const results = await Promise.allSettled(
            admins.map((admin) =>
                createNotification({
                    recipient: admin._id,
                    sender,
                    type,
                    title,
                    message,
                    relatedTask,
                    relatedProject,
                    link,
                })
            )
        );

        const notifications = results
            .filter((result) => result.status === "fulfilled")
            .map((result) => result.value);

        const failures = results.filter(
            (result) => result.status === "rejected"
        );

        if (failures.length > 0) {
            console.error(
                `${failures.length} admin notification(s) failed.`
            );

            throw failures[0].reason;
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
