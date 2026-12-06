
import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
    {
        recipient: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: [true, "Notification recipient is required"],
        },

        sender: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },

        type: {
            type: String,
            enum: [
                "task-assigned",
                "task-accepted",
                "task-rejected",
                "task-updated",
                "task-deadline",
                "task-overdue",
                "project-created",
                "project-updated",
                "bug-reported",
                "bug-updated",
                "system",
                "employee-login",
            ],
            required: [true, "Notification type is required"],
        },

        title: {
            type: String,
            required: [true, "Notification title is required"],
            trim: true,
            maxlength: [150, "Title cannot exceed 150 characters"],
        },

        message: {
            type: String,
            required: [true, "Notification message is required"],
            trim: true,
            maxlength: [500, "Message cannot exceed 500 characters"],
        },

        relatedTask: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Task",
            default: null,
        },

        relatedProject: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Project",
            default: null,
        },

        isRead: {
            type: Boolean,
            default: false,
        },

        readAt: {
            type: Date,
            default: null,
        },

        link: {
            type: String,
            default: "",
            trim: true,
            maxlength: [500, "Notification link cannot exceed 500 characters"],
            validate: {
                validator: function (value) {
                    if (!value) return true;

                    // Only allow internal application paths.
                    return (
                        value.startsWith("/") &&
                        !value.startsWith("//") &&
                        !value.includes("\\") &&
                        !/[\r\n]/.test(value)
                    );
                },
                message: "Notification link must be a safe internal path",
            },
        },
    },
    {
        timestamps: true,
    }
);

// ========================================
// MAINTAIN READ TIMESTAMP
// ========================================

notificationSchema.pre("save", function () {
    if (this.isModified("isRead")) {
        if (this.isRead) {
            this.readAt = this.readAt || new Date();
        } else {
            this.readAt = null;
        }
    }
});

// ========================================
// PERFORMANCE INDEXES
// ========================================

// Retrieve a user's newest notifications.
notificationSchema.index({
    recipient: 1,
    createdAt: -1,
});

// Quickly retrieve unread notifications for a user.
notificationSchema.index({
    recipient: 1,
    isRead: 1,
});

// ========================================
// MODEL
// ========================================

const Notification = mongoose.model(
    "Notification",
    notificationSchema
);

export default Notification;
