
import mongoose from "mongoose";

import Project from "../models/Project.js";
import User from "../models/User.js";
import Task from "../models/Task.js";
import BugReport from "../models/BugReport.js";

// Validate enum values using the Project model
const isValidEnum = (field, value) => {
    const allowedValues =
        Project.schema.path(field)?.enumValues || [];

    return allowedValues.includes(value);
};

// Validate and normalize date values
const parseDate = (value) => {
    if (
        typeof value !== "string" &&
        !(value instanceof Date)
    ) {
        return null;
    }

    if (typeof value === "string" && !value.trim()) {
        return null;
    }

    const date = new Date(value);

    return Number.isNaN(date.getTime()) ? null : date;
};

// Validate project manager
const findActiveAdmin = async (managerId) => {
    if (!mongoose.isValidObjectId(managerId)) {
        return null;
    }

    return User.findOne({
        _id: managerId,
        role: "admin",
        isActive: true,
    }).select("_id");
};

// Validate team member IDs
const validateTeamMembers = async (memberIds) => {
    if (!Array.isArray(memberIds)) {
        return {
            valid: false,
            message: "Team members must be an array",
        };
    }

    if (
        !memberIds.every(
            (id) =>
                typeof id === "string" &&
                mongoose.isValidObjectId(id)
        )
    ) {
        return {
            valid: false,
            message: "One or more team member IDs are invalid",
        };
    }

    const normalizedIds = memberIds.map((id) => id.toString());

    const uniqueIds = [...new Set(normalizedIds)];

    if (uniqueIds.length !== normalizedIds.length) {
        return {
            valid: false,
            message: "Duplicate team members are not allowed",
        };
    }

    if (uniqueIds.length === 0) {
        return {
            valid: true,
            memberIds: [],
        };
    }

    const validMembers = await User.find({
        _id: { $in: uniqueIds },
        role: "employee",
        isActive: true,
    }).select("_id");

    if (validMembers.length !== uniqueIds.length) {
        return {
            valid: false,
            message: "All team members must be active employees",
        };
    }

    return {
        valid: true,
        memberIds: uniqueIds,
    };
};

// Handle duplicate project code errors
const handleProjectError = (error, res, next) => {
    if (error.code === 11000) {
        return res.status(409).json({
            success: false,
            message: "Project code already exists",
        });
    }

    return next(error);
};

// CREATE PROJECT - ADMIN
export const createProject = async (req, res, next) => {
    try {
        const {
            name,
            description,
            projectCode,
            startDate,
            endDate,
            status,
            priority,
            manager,
            teamMembers = [],
        } = req.body || {};

        // Required field validation
        if (
            typeof name !== "string" ||
            !name.trim() ||
            name.trim().length > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "Project name is required and cannot exceed 100 characters",
            });
        }

        if (
            typeof description !== "string" ||
            !description.trim() ||
            description.trim().length > 5000
        ) {
            return res.status(400).json({
                success: false,
                message: "Project description is required and cannot exceed 5000 characters",
            });
        }

        if (
            typeof projectCode !== "string" ||
            !projectCode.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Project code is required",
            });
        }

        if (
            typeof manager !== "string" ||
            !mongoose.isValidObjectId(manager)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid project manager ID",
            });
        }

        const normalizedCode = projectCode.trim().toUpperCase();

        const parsedStartDate = parseDate(startDate);
        const parsedEndDate = parseDate(endDate);

        if (!parsedStartDate || !parsedEndDate) {
            return res.status(400).json({
                success: false,
                message: "Valid project start and end dates are required",
            });
        }

        if (parsedEndDate < parsedStartDate) {
            return res.status(400).json({
                success: false,
                message: "Project end date cannot be before start date",
            });
        }

        if (
            status !== undefined &&
            !isValidEnum("status", status)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid project status",
            });
        }

        if (
            priority !== undefined &&
            !isValidEnum("priority", priority)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid project priority",
            });
        }

        // Validate manager
        const managerUser = await findActiveAdmin(manager);

        if (!managerUser) {
            return res.status(400).json({
                success: false,
                message: "Project manager must be an active Admin",
            });
        }

        // Validate team members
        const teamValidation =
            await validateTeamMembers(teamMembers);

        if (!teamValidation.valid) {
            return res.status(400).json({
                success: false,
                message: teamValidation.message,
            });
        }

        // Check duplicate project code
        const existingProject = await Project.findOne({
            projectCode: normalizedCode,
        }).select("_id");

        if (existingProject) {
            return res.status(409).json({
                success: false,
                message: "Project code already exists",
            });
        }

        const project = await Project.create({
            name: name.trim(),
            description: description.trim(),
            projectCode: normalizedCode,
            startDate: parsedStartDate,
            endDate: parsedEndDate,
            status: status || "planning",
            priority: priority || "medium",
            manager: managerUser._id,
            teamMembers: teamValidation.memberIds,
            createdBy: req.user._id,
        });

        return res.status(201).json({
            success: true,
            message: "Project created successfully",
            project,
        });
    } catch (error) {
        return handleProjectError(error, res, next);
    }
};

// GET ALL PROJECTS - ADMIN
export const getProjects = async (req, res, next) => {
    try {
        const projects = await Project.find()
            .populate("manager", "name email")
            .populate(
                "teamMembers",
                "name email department designation"
            )
            .populate("createdBy", "name email")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: projects.length,
            projects,
        });
    } catch (error) {
        next(error);
    }
};

// GET ONE PROJECT - ADMIN
export const getProjectById = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid project ID",
            });
        }

        const project = await Project.findById(id)
            .populate("manager", "name email")
            .populate(
                "teamMembers",
                "name email department designation"
            )
            .populate("createdBy", "name email");

        if (!project) {
            return res.status(404).json({
                success: false,
                message: "Project not found",
            });
        }

        return res.status(200).json({
            success: true,
            project,
        });
    } catch (error) {
        next(error);
    }
};

// UPDATE PROJECT - ADMIN
export const updateProject = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid project ID",
            });
        }

        const project = await Project.findById(id);

        if (!project) {
            return res.status(404).json({
                success: false,
                message: "Project not found",
            });
        }

        const body = req.body || {};

        const allowedFields = [
            "name",
            "description",
            "projectCode",
            "startDate",
            "endDate",
            "status",
            "priority",
            "manager",
            "teamMembers",
            "progress",
        ];

        const updates = {};

        for (const field of allowedFields) {
            if (body[field] !== undefined) {
                updates[field] = body[field];
            }
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                success: false,
                message: "No valid update fields provided",
            });
        }

        // Validate name
        if (updates.name !== undefined) {
            if (
                typeof updates.name !== "string" ||
                !updates.name.trim() ||
                updates.name.trim().length > 100
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Project name is required and cannot exceed 100 characters",
                });
            }

            updates.name = updates.name.trim();
        }

        // Validate description
        if (updates.description !== undefined) {
            if (
                typeof updates.description !== "string" ||
                !updates.description.trim() ||
                updates.description.trim().length > 5000
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Project description is required and cannot exceed 5000 characters",
                });
            }

            updates.description = updates.description.trim();
        }

        // Validate project code
        if (updates.projectCode !== undefined) {
            if (
                typeof updates.projectCode !== "string" ||
                !updates.projectCode.trim()
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Project code cannot be empty",
                });
            }

            updates.projectCode =
                updates.projectCode.trim().toUpperCase();

            const duplicateCode = await Project.findOne({
                projectCode: updates.projectCode,
                _id: { $ne: id },
            }).select("_id");

            if (duplicateCode) {
                return res.status(409).json({
                    success: false,
                    message: "Project code already exists",
                });
            }
        }

        // Validate dates together with existing values
        const newStartDate =
            updates.startDate !== undefined
                ? parseDate(updates.startDate)
                : project.startDate;

        const newEndDate =
            updates.endDate !== undefined
                ? parseDate(updates.endDate)
                : project.endDate;

        if (!newStartDate || !newEndDate) {
            return res.status(400).json({
                success: false,
                message: "Invalid project date",
            });
        }

        if (newEndDate < newStartDate) {
            return res.status(400).json({
                success: false,
                message: "Project end date cannot be before start date",
            });
        }

        if (updates.startDate !== undefined) {
            updates.startDate = newStartDate;
        }

        if (updates.endDate !== undefined) {
            updates.endDate = newEndDate;
        }

        // Validate status
        if (
            updates.status !== undefined &&
            !isValidEnum("status", updates.status)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid project status",
            });
        }

        // Validate priority
        if (
            updates.priority !== undefined &&
            !isValidEnum("priority", updates.priority)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid project priority",
            });
        }

        // Validate progress
        if (updates.progress !== undefined) {
            const progress = Number(updates.progress);

            if (
                updates.progress === "" ||
                !Number.isFinite(progress) ||
                progress < 0 ||
                progress > 100
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Project progress must be a number between 0 and 100",
                });
            }

            updates.progress = progress;
        }

        // Validate manager
        if (updates.manager !== undefined) {
            const managerUser =
                await findActiveAdmin(updates.manager);

            if (!managerUser) {
                return res.status(400).json({
                    success: false,
                    message: "Project manager must be an active Admin",
                });
            }

            updates.manager = managerUser._id;
        }

        // Validate team members
        if (updates.teamMembers !== undefined) {
            const teamValidation =
                await validateTeamMembers(updates.teamMembers);

            if (!teamValidation.valid) {
                return res.status(400).json({
                    success: false,
                    message: teamValidation.message,
                });
            }

            updates.teamMembers = teamValidation.memberIds;
        }

        Object.assign(project, updates);

        await project.save();

        return res.status(200).json({
            success: true,
            message: "Project updated successfully",
            project,
        });
    } catch (error) {
        return handleProjectError(error, res, next);
    }
};

// DELETE PROJECT - ADMIN
export const deleteProject = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid project ID",
            });
        }

        const project = await Project.findById(id);

        if (!project) {
            return res.status(404).json({
                success: false,
                message: "Project not found",
            });
        }

        // Prevent deleting a project that still has tasks
        const existingTask = await Task.exists({
            project: project._id,
        });

        if (existingTask) {
            return res.status(409).json({
                success: false,
                message:
                    "This project has tasks. Remove or reassign its tasks before deleting the project.",
            });
        }

        // Prevent leaving bug reports without their project
        const existingBug = await BugReport.exists({
            project: project._id,
        });

        if (existingBug) {
            return res.status(409).json({
                success: false,
                message:
                    "This project has bug reports. Resolve or remove its bug reports before deleting the project.",
            });
        }

        await project.deleteOne();

        return res.status(200).json({
            success: true,
            message: "Project deleted successfully",
        });
    } catch (error) {
        next(error);
    }
};

// GET PROJECTS ASSIGNED TO THE LOGGED-IN EMPLOYEE
export const getMyProjects = async (req, res, next) => {
    try {
        const employeeId = req.user._id;

        const projects = await Project.find({
            teamMembers: employeeId,
        })
            .populate("manager", "name email")
            .populate(
                "teamMembers",
                "name email department designation"
            )
            .populate("createdBy", "name email")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: projects.length,
            projects,
        });
    } catch (error) {
        next(error);
    }
};
