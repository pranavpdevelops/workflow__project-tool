
import mongoose from "mongoose";

import Task from "../models/Task.js";
import Project from "../models/Project.js";
import User from "../models/User.js";
import BugReport from "../models/BugReport.js";

import { createNotification } from "../services/notificationService.js";
import { createActivity } from "../services/activityService.js";

// Validate project and employee assignment
const validateProjectAssignment = async (
    projectId,
    employeeId
) => {
    if (
        !mongoose.isValidObjectId(projectId) ||
        !mongoose.isValidObjectId(employeeId)
    ) {
        return {
            valid: false,
            message: "Invalid project or employee ID",
        };
    }

    const project = await Project.findById(projectId);

    if (!project) {
        return {
            valid: false,
            message: "Project not found",
        };
    }

    const employee = await User.findOne({
        _id: employeeId,
        role: "employee",
        isActive: true,
    });

    if (!employee) {
        return {
            valid: false,
            message: "Assigned user must be an active employee",
        };
    }

    const isTeamMember = project.teamMembers.some(
        (memberId) =>
            memberId.toString() === employeeId.toString()
    );

    if (!isTeamMember) {
        return {
            valid: false,
            message: "Employee must belong to the selected project team",
        };
    }

    return {
        valid: true,
        project,
        employee,
    };
};

// Create and assign a task
export const createTask = async (req, res, next) => {
    try {
        const {
            title,
            description,
            project,
            assignedTo,
            priority,
            startDate,
            dueDate,
        } = req.body;

        if (
            !title ||
            !description ||
            !project ||
            !assignedTo ||
            !startDate ||
            !dueDate
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide all required task fields",
            });
        }

        const assignment = await validateProjectAssignment(
            project,
            assignedTo
        );

        if (!assignment.valid) {
            return res.status(400).json({
                success: false,
                message: assignment.message,
            });
        }

        const task = await Task.create({
            title,
            description,
            project,
            assignedTo,
            assignedBy: req.user._id,
            priority,
            startDate,
            dueDate,
        });

        // Notify the assigned employee
        try {
            await createNotification({
                recipient: assignedTo,
                sender: req.user._id,
                type: "task-assigned",
                title: "New Task Assigned",
                message: `Admin assigned you a new task: ${task.title}`,
                relatedTask: task._id,
                relatedProject: project,
                link: `/employee/tasks/${task._id}`,
            });
        } catch (notificationError) {
            console.error(
                "Task notification error:",
                notificationError.message
            );
        }

        // Record task assignment activity
        try {
            await createActivity({
                user: req.user._id,
                action: "task-assigned",
                description: `Admin assigned task "${task.title}" to an employee`,
                entityType: "Task",
                entityId: task._id,
                ipAddress: req.ip,
                metadata: {
                    taskTitle: task.title,
                    assignedTo: task.assignedTo,
                    project: task.project,
                },
            });
        } catch (activityError) {
            console.error(
                "Task activity logging failed:",
                activityError.message
            );
        }

        const populatedTask = await Task.findById(task._id)
            .populate("project", "name projectCode")
            .populate("assignedTo", "name email")
            .populate("assignedBy", "name email");

        return res.status(201).json({
            success: true,
            message: "Task created and assigned successfully",
            task: populatedTask,
        });
    } catch (error) {
        next(error);
    }
};

// Get all tasks (Admin)
export const getTasks = async (req, res, next) => {
    try {
        const tasks = await Task.find()
            .populate("project", "name projectCode")
            .populate("assignedTo", "name email")
            .populate("assignedBy", "name email")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: tasks.length,
            tasks,
        });
    } catch (error) {
        next(error);
    }
};

// Get one task by ID (Admin)
export const getTaskById = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid task ID",
            });
        }

        const task = await Task.findById(id)
            .populate("project", "name projectCode")
            .populate("assignedTo", "name email")
            .populate("assignedBy", "name email");

        if (!task) {
            return res.status(404).json({
                success: false,
                message: "Task not found",
            });
        }

        return res.status(200).json({
            success: true,
            task,
        });
    } catch (error) {
        next(error);
    }
};

// Update task (Admin)
export const updateTask = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid task ID",
            });
        }

        const task = await Task.findById(id);

        if (!task) {
            return res.status(404).json({
                success: false,
                message: "Task not found",
            });
        }

        const allowedFields = [
            "title",
            "description",
            "project",
            "assignedTo",
            "priority",
            "status",
            "progress",
            "startDate",
            "dueDate",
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
            req.body.acceptanceStatus !== undefined ||
            req.body.rejectionReason !== undefined
        ) {
            return res.status(400).json({
                success: false,
                message: "Task acceptance must be handled by the employee",
            });
        }

        const finalProjectId = updates.project || task.project;
        const finalEmployeeId = updates.assignedTo || task.assignedTo;

        const assignment = await validateProjectAssignment(
            finalProjectId,
            finalEmployeeId
        );

        if (!assignment.valid) {
            return res.status(400).json({
                success: false,
                message: assignment.message,
            });
        }

        const finalStatus = updates.status || task.status;

        const finalProgress =
            updates.progress !== undefined
                ? Number(updates.progress)
                : task.progress;

        if (
            !Number.isFinite(finalProgress) ||
            finalProgress < 0 ||
            finalProgress > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "Progress must be between 0 and 100",
            });
        }

        if (finalStatus === "completed" && finalProgress !== 100) {
            return res.status(400).json({
                success: false,
                message: "A completed task must have 100% progress",
            });
        }

        if (finalStatus !== "completed" && finalProgress === 100) {
            return res.status(400).json({
                success: false,
                message: "Set task status to completed when progress reaches 100%",
            });
        }

        Object.assign(task, updates);
        await task.save();

        const updatedTask = await Task.findById(task._id)
            .populate("project", "name projectCode")
            .populate("assignedTo", "name email")
            .populate("assignedBy", "name email");

        return res.status(200).json({
            success: true,
            message: "Task updated successfully",
            task: updatedTask,
        });
    } catch (error) {
        next(error);
    }
};

// Delete task (Admin)
export const deleteTask = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid task ID",
            });
        }

        const task = await Task.findById(id);

        if (!task) {
            return res.status(404).json({
                success: false,
                message: "Task not found",
            });
        }

        const linkedBugReport = await BugReport.exists({
            task: task._id,
        });

        if (linkedBugReport) {
            return res.status(409).json({
                success: false,
                message:
                    "This task has linked bug reports. Resolve or unlink them before deleting the task.",
            });
        }

        await task.deleteOne();

        return res.status(200).json({
            success: true,
            message: "Task deleted successfully",
        });
    } catch (error) {
        next(error);
    }
};




export const reassignRejectedTask = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { assignedTo } = req.body;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid task ID",
            });
        }

        const task = await Task.findById(id);

        if (!task) {
            return res.status(404).json({
                success: false,
                message: "Task not found",
            });
        }

        if (task.acceptanceStatus !== "rejected") {
            return res.status(400).json({
                success: false,
                message: "Only rejected tasks can be reassigned",
            });
        }

        // Use the selected employee, or retain the current employee.
        const targetEmployeeId = assignedTo || task.assignedTo;

        // Validate employee, project and project-team membership.
        await validateProjectAssignment(
            task.project,
            targetEmployeeId
        );

        const previousEmployeeId = task.assignedTo;

        // Assign the task to the selected employee.
        task.assignedTo = targetEmployeeId;

        // Reset the task so the employee can review it again.
        task.acceptanceStatus = "pending";
        task.rejectionReason = "";
        task.status = "todo";
        task.progress = 0;

        await task.save();

        // Notify the newly assigned employee.
        try {
            await createNotification({
                recipient: targetEmployeeId,
                sender: req.user._id,
                type: "task-assigned",
                title: "Task Reassigned",
                message: `The task "${task.title}" has been reassigned to you. Please review and accept it.`,
                relatedTask: task._id,
                relatedProject: task.project,
                link: "/employee/tasks",
            });
        } catch (notificationError) {
            console.error(
                "Task reassignment notification error:",
                notificationError.message
            );
        }

        // Record reassignment activity.
        try {
            await createActivity({
                user: req.user._id,
                action: "task-reassigned",
                description: `Admin reassigned "${task.title}" to another employee or reassigned it to the same employee`,
                entityType: "Task",
                entityId: task._id,
                ipAddress: req.ip,
                metadata: {
                    taskTitle: task.title,
                    previousEmployee: previousEmployeeId,
                    assignedTo: targetEmployeeId,
                    project: task.project,
                },
            });
        } catch (activityError) {
            console.error(
                "Task reassignment activity error:",
                activityError.message
            );
        }

        const updatedTask = await Task.findById(task._id)
            .populate("project", "name projectCode")
            .populate("assignedTo", "name email")
            .populate("assignedBy", "name email");

        return res.status(200).json({
            success: true,
            message: "Task reassigned successfully",
            task: updatedTask,
        });
    } catch (error) {
        next(error);
    }
};
