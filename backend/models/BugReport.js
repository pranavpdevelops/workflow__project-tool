
import mongoose from "mongoose";

const bugReportSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: [true, "Bug title is required"],
            trim: true,
            maxlength: 150,
        },

        description: {
            type: String,
            required: [true, "Bug description is required"],
            trim: true,
        },

        project: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Project",
            required: true,
        },

        task: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Task",
            default: null,
        },

        reportedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        assignedTo: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },

        severity: {
            type: String,
            enum: ["low", "medium", "high", "critical"],
            default: "medium",
        },

        status: {
            type: String,
            enum: ["open", "in-progress", "resolved", "closed"],
            default: "open",
        },

        steps: {
            type: String,
            default: "",
        },

        expected: {
            type: String,
            default: "",
        },

        actual: {
            type: String,
            default: "",
        },

        adminNotes: {
            type: String,
            default: "",
        },

        employeeUpdates: [
            {
                message: {
                    type: String,
                    required: true,
                    trim: true,
                },
                updatedBy: {
                    type: mongoose.Schema.Types.ObjectId,
                    ref: "User",
                    required: true,
                },
                createdAt: {
                    type: Date,
                    default: Date.now,
                },
            },
        ],

        resolvedAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

bugReportSchema.index({ reportedBy: 1, createdAt: -1 });
bugReportSchema.index({ assignedTo: 1, status: 1 });
bugReportSchema.index({ project: 1, status: 1 });

const BugReport = mongoose.model("BugReport", bugReportSchema);

export default BugReport;
