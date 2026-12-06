
import mongoose from "mongoose";

const taskSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: [true, "Task title is required"],
            trim: true,
            maxlength: [150, "Task title cannot exceed 150 characters"],
        },

        description: {
            type: String,
            required: [true, "Task description is required"],
            trim: true,
            maxlength: [5000, "Task description cannot exceed 5000 characters"],
        },

        project: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Project",
            required: true,
            index: true,
        },

        assignedTo: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },

        assignedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        acceptanceStatus: {
            type: String,
            enum: ["pending", "accepted", "rejected"],
            default: "pending",
        },

        rejectionReason: {
            type: String,
            trim: true,
            maxlength: [500, "Rejection reason cannot exceed 500 characters"],
            default: "",
        },

        status: {
            type: String,
            enum: [
                "todo",
                "in-progress",
                "in-review",
                "completed",
                "blocked",
            ],
            default: "todo",
        },

        priority: {
            type: String,
            enum: ["low", "medium", "high", "critical"],
            default: "medium",
        },

        progress: {
            type: Number,
            min: 0,
            max: 100,
            default: 0,
        },

        startDate: {
            type: Date,
            required: [true, "Task start date is required"],
        },

        dueDate: {
            type: Date,
            required: [true, "Task due date is required"],
        },

        completedAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

// Validate task dates
taskSchema.pre("validate", function () {
    if (
        this.startDate &&
        this.dueDate &&
        this.dueDate < this.startDate
    ) {
        this.invalidate(
            "dueDate",
            "Task due date cannot be before the start date"
        );
    }
});

// Maintain completion information
taskSchema.pre("save", function () {
    if (this.isModified("status")) {
        if (this.status === "completed") {
            this.progress = 100;

            if (!this.completedAt) {
                this.completedAt = new Date();
            }
        } else {
            this.completedAt = null;
        }
    }
});

// Query performance indexes
taskSchema.index({ assignedTo: 1, dueDate: 1 });
taskSchema.index({ project: 1, createdAt: -1 });
taskSchema.index({ assignedBy: 1, createdAt: -1 });

const Task = mongoose.model("Task", taskSchema);

export default Task;
