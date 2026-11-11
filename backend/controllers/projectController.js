
import mongoose from "mongoose";
import Project from "../models/Project.js";
import User from "../models/User.js";

// Create a new project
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
            teamMembers,
        } = req.body;

        // Required field validation
        if (
            !name ||
            !description ||
            !projectCode ||
            !startDate ||
            !endDate ||
            !manager
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide all required project fields",
            });
        }

        // Validate manager ID
        if (!mongoose.isValidObjectId(manager)) {
            return res.status(400).json({
                success: false,
                message: "Invalid project manager ID",
            });
        }

        // Check project manager
        const managerUser = await User.findOne({
            _id: manager,
            role: "admin",
            isActive: true,
        });

        if (!managerUser) {
            return res.status(400).json({
                success: false,
                message: "Project manager must be an active Admin",
            });
        }

        // Validate team members
        const memberIds = teamMembers || [];

        if (!Array.isArray(memberIds)) {
            return res.status(400).json({
                success: false,
                message: "Team members must be an array",
            });
        }

        const uniqueMemberIds = [...new Set(memberIds.map(String))];

        if (uniqueMemberIds.length !== memberIds.length) {
            return res.status(400).json({
                success: false,
                message: "Duplicate team members are not allowed",
            });
        }

        if (!memberIds.every((id) => mongoose.isValidObjectId(id))) {
            return res.status(400).json({
                success: false,
                message: "One or more team member IDs are invalid",
            });
        }

        if (memberIds.length > 0) {
            const validMembers = await User.find({
                _id: { $in: memberIds },
                role: "employee",
                isActive: true,
            }).select("_id");

            if (validMembers.length !== memberIds.length) {
                return res.status(400).json({
                    success: false,
                    message: "All team members must be active employees",
                });
            }
        }

        // Check duplicate project code
        const existingProject = await Project.findOne({
            projectCode: projectCode.trim().toUpperCase(),
        });

        if (existingProject) {
            return res.status(409).json({
                success: false,
                message: "Project code already exists",
            });
        }

        // Create project
        const project = await Project.create({
            name,
            description,
            projectCode,
            startDate,
            endDate,
            status,
            priority,
            manager,
            teamMembers: memberIds,
            createdBy: req.user._id,
        });

        return res.status(201).json({
            success: true,
            message: "Project created successfully",
            project,
        });
    } catch (error) {
        next(error);
    }
};

// Get all projects
export const getProjects = async (req, res, next) => {
    try {
        const projects = await Project.find()
            .populate("manager", "name email")
            .populate("teamMembers", "name email department designation")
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

// Get one project by ID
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
            .populate("teamMembers", "name email department designation")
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

// Update project
export const updateProject = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid project ID",
            });
        }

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
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field];
            }
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                success: false,
                message: "No valid update fields provided",
            });
        }

        if (
            updates.manager !== undefined &&
            !mongoose.isValidObjectId(updates.manager)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid project manager ID",
            });
        }

        if (updates.manager !== undefined) {
            const managerUser = await User.findOne({
                _id: updates.manager,
                role: "admin",
                isActive: true,
            });

            if (!managerUser) {
                return res.status(400).json({
                    success: false,
                    message: "Project manager must be an active Admin",
                });
            }
        }

        if (updates.teamMembers !== undefined) {
            if (!Array.isArray(updates.teamMembers)) {
                return res.status(400).json({
                    success: false,
                    message: "Team members must be an array",
                });
            }

            const uniqueIds = [...new Set(updates.teamMembers.map(String))];

            if (uniqueIds.length !== updates.teamMembers.length) {
                return res.status(400).json({
                    success: false,
                    message: "Duplicate team members are not allowed",
                });
            }

            if (
                !updates.teamMembers.every((memberId) =>
                    mongoose.isValidObjectId(memberId)
                )
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid team member ID",
                });
            }

            const validMembers = await User.find({
                _id: { $in: updates.teamMembers },
                role: "employee",
                isActive: true,
            }).select("_id");

            if (validMembers.length !== updates.teamMembers.length) {
                return res.status(400).json({
                    success: false,
                    message: "All team members must be active employees",
                });
            }
        }

        if (updates.projectCode !== undefined) {
            updates.projectCode = updates.projectCode.trim().toUpperCase();

            const duplicateCode = await Project.findOne({
                projectCode: updates.projectCode,
                _id: { $ne: id },
            });

            if (duplicateCode) {
                return res.status(409).json({
                    success: false,
                    message: "Project code already exists",
                });
            }
        }

        const project = await Project.findById(id);

        if (!project) {
            return res.status(404).json({
                success: false,
                message: "Project not found",
            });
        }

        Object.assign(project, updates);

        // Save runs Mongoose validation and model middleware
        await project.save();

        return res.status(200).json({
            success: true,
            message: "Project updated successfully",
            project,
        });
    } catch (error) {
        next(error);
    }
};

// Delete project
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
        const Task = (await import("../models/Task.js")).default;

        const existingTasks = await Task.exists({
            project: project._id,
        });

        if (existingTasks) {
            return res.status(409).json({
                success: false,
                message:
                    "This project has tasks. Remove or reassign its tasks before deleting the project.",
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

// Get all projects assigned to the logged-in employee
export const getMyProjects = async (req, res, next) => {
    try {
        const employeeId = req.user._id;

        const projects = await Project.find({
            teamMembers: employeeId,
        })
            .populate("manager", "name email")
            .populate("teamMembers", "name email department designation")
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
