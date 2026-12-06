
import mongoose from "mongoose";

const projectSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, "Project name is required"],
            trim: true,
            maxlength: [100, "Project name cannot exceed 100 characters"],
        },

        description: {
            type: String,
            required: [true, "Project description is required"],
            trim: true,
            maxlength: [5000, "Project description cannot exceed 5000 characters"],
        },

        projectCode: {
            type: String,
            required: [true, "Project code is required"],
            unique: true,
            uppercase: true,
            trim: true,
            maxlength: [30, "Project code cannot exceed 30 characters"],
            match: [
                /^[A-Z0-9_-]+$/,
                "Project code can contain only letters, numbers, hyphens and underscores",
            ],
        },

        startDate: {
            type: Date,
            required: [true, "Start date is required"],
        },

        endDate: {
            type: Date,
            required: [true, "End date is required"],
        },

        status: {
            type: String,
            enum: [
                "planning",
                "active",
                "on-hold",
                "completed",
                "cancelled",
            ],
            default: "planning",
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

        manager: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },

        teamMembers: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
            },
        ],

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
    },
    {
        timestamps: true,
    }
);

// Validate project dates
projectSchema.pre("validate", function () {
    if (
        this.startDate &&
        this.endDate &&
        this.endDate < this.startDate
    ) {
        this.invalidate(
            "endDate",
            "Project end date cannot be before start date"
        );
    }
});

// Prevent duplicate employees in the team
projectSchema.pre("validate", function () {
    if (this.teamMembers?.length) {
        const memberIds = this.teamMembers.map((id) =>
            id.toString()
        );

        if (new Set(memberIds).size !== memberIds.length) {
            this.invalidate(
                "teamMembers",
                "An employee cannot be added more than once"
            );
        }
    }
});

// Query performance indexes
projectSchema.index({ teamMembers: 1 });
projectSchema.index({ status: 1, createdAt: -1 });

const Project = mongoose.model("Project", projectSchema);

export default Project;
