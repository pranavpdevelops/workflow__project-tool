
import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
    {
        recipient: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: [true, "Notification recipient is required"],
            index: true,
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
        },
    },
    {
        timestamps: true,
    }
);

// Automatically maintain readAt
notificationSchema.pre("save", function () {
    if (this.isModified("isRead")) {
        if (this.isRead) {
            this.readAt = this.readAt || new Date();
        } else {
            this.readAt = null;
        }
    }
});

// Index for retrieving a user's newest notifications
notificationSchema.index({
    recipient: 1,
    createdAt: -1,
});

const Notification = mongoose.model(
    "Notification",
    notificationSchema
);

export default Notification;
