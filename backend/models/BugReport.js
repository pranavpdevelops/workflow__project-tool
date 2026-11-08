
import mongoose from "mongoose";

const bugReportSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: [true, "Bug title is required"],
            trim: true,
            maxlength: [150, "Bug title cannot exceed 150 characters"],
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
            enum: [
                "open",
                "in-progress",
                "resolved",
                "closed",
                "reopened",
            ],
            default: "open",
        },

        stepsToReproduce: {
            type: String,
            trim: true,
            default: "",
        },

        expectedResult: {
            type: String,
            trim: true,
            default: "",
        },

        actualResult: {
            type: String,
            trim: true,
            default: "",
        },

        adminNotes: {
            type: String,
            trim: true,
            default: "",
        },

        resolvedAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

// Automatically manage the resolution date
bugReportSchema.pre("save", function () {
    if (this.isModified("status")) {
        if (this.status === "resolved" || this.status === "closed") {
            this.resolvedAt = this.resolvedAt || new Date();
        } else {
            this.resolvedAt = null;
        }
    }
});

// Indexes for filtering bug reports
bugReportSchema.index({
    project: 1,
    status: 1,
});

bugReportSchema.index({
    reportedBy: 1,
    createdAt: -1,
});

const BugReport = mongoose.model(
    "BugReport",
    bugReportSchema
);

export default BugReport;
