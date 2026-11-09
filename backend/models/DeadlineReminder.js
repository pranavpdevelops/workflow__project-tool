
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
        sentAt: {
            type: Date,
            default: Date.now,
        },
    },
    { timestamps: true }
);

// Prevent duplicate reminders for the same task and deadline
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
