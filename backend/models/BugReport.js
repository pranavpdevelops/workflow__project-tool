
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
            maxlength: [5000, "Bug description cannot exceed 5000 characters"],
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
            trim: true,
            default: "",
            maxlength: 5000,
        },

        expected: {
            type: String,
            trim: true,
            default: "",
            maxlength: 3000,
        },

        actual: {
            type: String,
            trim: true,
            default: "",
            maxlength: 3000,
        },

        adminNotes: {
            type: String,
            trim: true,
            default: "",
            maxlength: 5000,
        },

        employeeUpdates: {
            type: [
                {
                    message: {
                        type: String,
                        required: true,
                        trim: true,
                        maxlength: 2000,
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
            default: [],
            validate: {
                validator: (updates) => updates.length <= 100,
                message: "A bug report cannot have more than 100 employee updates",
            },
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

// Maintain resolution information
bugReportSchema.pre("save", function () {
    if (this.isModified("status")) {
        if (this.status === "resolved") {
            if (!this.resolvedAt) {
                this.resolvedAt = new Date();
            }
        } else {
            this.resolvedAt = null;
        }
    }
});

// Database indexes
bugReportSchema.index({ reportedBy: 1, createdAt: -1 });
bugReportSchema.index({ assignedTo: 1, status: 1 });
bugReportSchema.index({ project: 1, status: 1 });
bugReportSchema.index({ task: 1 });

const BugReport = mongoose.model("BugReport", bugReportSchema);

export default BugReport;
