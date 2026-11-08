
import mongoose from "mongoose";

const activitySchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },

        action: {
            type: String,
            enum: [
                "employee-created",
                "employee-updated",
                "employee-deactivated",

                "project-created",
                "project-updated",
                "project-deleted",

                "task-created",
                "task-assigned",
                "task-accepted",
                "task-rejected",
                "task-updated",
                "task-completed",

                "bug-reported",
                "bug-assigned",
                "bug-updated",
                "bug-resolved",

                "message-sent",
                "user-login",
                "user-logout",

                "other",
            ],
            required: true,
        },

        description: {
            type: String,
            required: true,
            trim: true,
            maxlength: [500, "Activity description cannot exceed 500 characters"],
        },

        entityType: {
            type: String,
            enum: [
                "User",
                "Project",
                "Task",
                "BugReport",
                "Conversation",
                "Message",
                "System",
            ],
            default: "System",
        },

        entityId: {
            type: mongoose.Schema.Types.ObjectId,
            default: null,
        },

        metadata: {
            type: mongoose.Schema.Types.Mixed,
            default: {},
        },

        ipAddress: {
            type: String,
            default: "",
            trim: true,
        },
    },
    {
        timestamps: true,
    }
);

// Retrieve recent activities for a user
activitySchema.index({
    user: 1,
    createdAt: -1,
});

// Retrieve activities for a particular resource
activitySchema.index({
    entityType: 1,
    entityId: 1,
    createdAt: -1,
});

// Automatically remove old activity logs after one year
activitySchema.index(
    { createdAt: 1 },
    { expireAfterSeconds: 60 * 60 * 24 * 365 }
);

const Activity = mongoose.model("Activity", activitySchema);

export default Activity;
