
import mongoose from "mongoose";

const deadlineReminderSchema = new mongoose.Schema(
    {
        task: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Task",
            required: true,
        },

        reminderType: {
            type: String,
            enum: ["one-day", "due", "overdue"],
            required: true,
        },

        deadlineDate: {
            type: Date,
            required: true,
        },

        // Existing reminder records remain treated as sent.
        emailStatus: {
            type: String,
            enum: ["pending", "sending", "sent", "failed"],
            default: "sent",
        },

        attempts: {
            type: Number,
            default: 0,
        },

        lastError: {
            type: String,
            default: "",
        },

        sentAt: {
            type: Date,
            default: null,
        },

        // Notification creation tracking
        notificationStatus: {
            type: String,
            enum: ["pending", "sending", "created"],
            default: "created",
        },

        notificationLockUntil: {
            type: Date,
            default: null,
        },

        // Email sending lock
        emailLockUntil: {
            type: Date,
            default: null,
        },
    },
    { timestamps: true }
);

// Prevent duplicate reminders for the same task,
// reminder type and deadline.
deadlineReminderSchema.index(
    {
        task: 1,
        reminderType: 1,
        deadlineDate: 1,
    },
    { unique: true }
);

const DeadlineReminder = mongoose.model(
    "DeadlineReminder",
    deadlineReminderSchema
);

export default DeadlineReminder;