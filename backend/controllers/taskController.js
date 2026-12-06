
import mongoose from "mongoose";

import Task from "../models/Task.js";
import Project from "../models/Project.js";
import User from "../models/User.js";
import BugReport from "../models/BugReport.js";
import DeadlineReminder from "../models/DeadlineReminder.js";

import { createNotification } from "../services/notificationService.js";
import { createActivity } from "../services/activityService.js";

// ========================================
// CONSTANTS
// ========================================

const TASK_STATUSES = [
    "todo",
    "in-progress",
    "in-review",
    "completed",
    "blocked",
];

const TASK_PRIORITIES = [
    "low",
    "medium",
    "high",
    "critical",
];

// ========================================
// HELPER: VALIDATE PROJECT ASSIGNMENT
// ========================================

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
            message:
                "Employee must belong to the selected project team",
        };
    }

    return {
        valid: true,
        project,
        employee,
    };
};

// ========================================
// HELPER: VALIDATE DATE
// ========================================

const parseDate = (value) => {
    if (
        typeof value !== "string" &&
        !(value instanceof Date)
    ) {
        return null;
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return null;
    }

    return date;
};

// ========================================
// HELPER: SEND NOTIFICATION SAFELY
// ========================================

const sendTaskNotification = async (notificationData) => {
    try {
        await createNotification(notificationData);
    } catch (error) {
        console.error(
            "Task notification failed:",
            error.message
        );
    }
};

// ========================================
// HELPER: RECORD ACTIVITY SAFELY
// ========================================

const recordTaskActivity = async (activityData) => {
    try {
        await createActivity(activityData);
    } catch (error) {
        console.error(
            "Task activity logging failed:",
            error.message
        );
    }
};

// ========================================
// HELPER: POPULATE TASK
// ========================================

const getPopulatedTask = async (taskId) => {
    return Task.findById(taskId)
        .populate("project", "name projectCode")
        .populate("assignedTo", "name email")
        .populate("assignedBy", "name email");
};

// ========================================
// CREATE TASK (ADMIN)
// ========================================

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
        } = req.body || {};

        // Validate required fields
        if (
            typeof title !== "string" ||
            !title.trim() ||
            typeof description !== "string" ||
            !description.trim() ||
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

        if (title.trim().length > 150) {
            return res.status(400).json({
                success: false,
                message: "Task title cannot exceed 150 characters",
            });
        }

        if (description.trim().length > 5000) {
            return res.status(400).json({
                success: false,
                message: "Task description cannot exceed 5000 characters",
            });
        }

        // Validate priority
        if (
            priority !== undefined &&
            !TASK_PRIORITIES.includes(priority)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid task priority",
            });
        }

        // Validate dates
        const parsedStartDate = parseDate(startDate);
        const parsedDueDate = parseDate(dueDate);

        if (!parsedStartDate || !parsedDueDate) {
            return res.status(400).json({
                success: false,
                message: "Please provide valid task dates",
            });
        }

        if (parsedDueDate < parsedStartDate) {
            return res.status(400).json({
                success: false,
                message: "Due date cannot be before the start date",
            });
        }

        // Validate project and employee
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
            title: title.trim(),
            description: description.trim(),
            project,
            assignedTo,
            assignedBy: req.user._id,
            priority: priority || "medium",
            startDate: parsedStartDate,
            dueDate: parsedDueDate,
        });

        // Notify assigned employee
        await sendTaskNotification({
            recipient: assignedTo,
            sender: req.user._id,
            type: "task-assigned",
            title: "New Task Assigned",
            message: `Admin assigned you a new task: ${task.title}`,
            relatedTask: task._id,
            relatedProject: project,
            link: `/employee/tasks/${task._id}`,
        });

        // Record activity
        await recordTaskActivity({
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

        const populatedTask = await getPopulatedTask(task._id);

        return res.status(201).json({
            success: true,
            message: "Task created and assigned successfully",
            task: populatedTask,
        });
    } catch (error) {
        next(error);
    }
};

// ========================================
// GET ALL TASKS (ADMIN)
// ========================================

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

// ========================================
// GET TASK BY ID (ADMIN)
// ========================================

export const getTaskById = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid task ID",
            });
        }

        const task = await getPopulatedTask(id);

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

// ========================================
// UPDATE TASK (ADMIN)
// ========================================

export const updateTask = async (req, res, next) => {
    try {
        const { id } = req.params;
        const body = req.body || {};

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid task ID",
            });
        }

        // Acceptance belongs to the employee workflow
        if (
            body.acceptanceStatus !== undefined ||
            body.rejectionReason !== undefined
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "Task acceptance must be handled by the employee",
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

        // Validate title
        if (updates.title !== undefined) {
            if (
                typeof updates.title !== "string" ||
                !updates.title.trim() ||
                updates.title.trim().length > 150
            ) {
                return res.status(400).json({
                    success: false,
                    message:
                        "Task title must be between 1 and 150 characters",
                });
            }

            updates.title = updates.title.trim();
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
                    message:
                        "Task description must be between 1 and 5000 characters",
                });
            }

            updates.description = updates.description.trim();
        }

        // Validate priority
        if (
            updates.priority !== undefined &&
            !TASK_PRIORITIES.includes(updates.priority)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid task priority",
            });
        }

        // Validate status
        if (
            updates.status !== undefined &&
            !TASK_STATUSES.includes(updates.status)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid task status",
            });
        }

        // Validate progress
        if (updates.progress !== undefined) {
            if (
                typeof updates.progress !== "number" &&
                typeof updates.progress !== "string"
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Progress must be a number between 0 and 100",
                });
            }

            if (
                typeof updates.progress === "string" &&
                !updates.progress.trim()
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Progress must be a number between 0 and 100",
                });
            }

            const progress = Number(updates.progress);

            if (
                !Number.isFinite(progress) ||
                progress < 0 ||
                progress > 100
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Progress must be between 0 and 100",
                });
            }

            updates.progress = progress;
        }

        // Validate dates
        if (updates.startDate !== undefined) {
            const date = parseDate(updates.startDate);

            if (!date) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid task start date",
                });
            }

            updates.startDate = date;
        }

        if (updates.dueDate !== undefined) {
            const date = parseDate(updates.dueDate);

            if (!date) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid task due date",
                });
            }

            updates.dueDate = date;
        }

        const previousEmployeeId = task.assignedTo.toString();
        const previousProjectId = task.project.toString();

        const finalProjectId =
            updates.project || task.project;

        const finalEmployeeId =
            updates.assignedTo || task.assignedTo;

        const assignmentChanged =
            previousEmployeeId !== finalEmployeeId.toString();

        const projectChanged =
            previousProjectId !== finalProjectId.toString();

        // Validate project and assigned employee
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

        // Do not silently change the project of a task
        // that already has linked bug reports.
        if (projectChanged) {
            const linkedBugReport = await BugReport.exists({
                task: task._id,
            });

            if (linkedBugReport) {
                return res.status(409).json({
                    success: false,
                    message:
                        "This task has linked bug reports. Unlink or resolve them before changing its project.",
                });
            }
        }

        const finalStartDate =
            updates.startDate || task.startDate;

        const finalDueDate =
            updates.dueDate || task.dueDate;

        if (finalDueDate < finalStartDate) {
            return res.status(400).json({
                success: false,
                message: "Due date cannot be before the start date",
            });
        }

        // Changing the assigned employee resets the task workflow.
        // The new employee must accept the task again.
        if (assignmentChanged) {
            updates.acceptanceStatus = "pending";
            updates.rejectionReason = "";
            updates.status = "todo";
            updates.progress = 0;
        }

        const finalStatus =
            updates.status !== undefined
                ? updates.status
                : task.status;

        const finalProgress =
            updates.progress !== undefined
                ? updates.progress
                : task.progress;

        if (
            finalStatus === "completed" &&
            finalProgress !== 100
        ) {
            return res.status(400).json({
                success: false,
                message: "A completed task must have 100% progress",
            });
        }

        if (
            finalStatus !== "completed" &&
            finalProgress === 100
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "Set task status to completed when progress reaches 100%",
            });
        }

        Object.assign(task, updates);

        await task.save();

        const newEmployeeId = task.assignedTo.toString();

        // Notify the newly/currently assigned employee
        await sendTaskNotification({
            recipient: newEmployeeId,
            sender: req.user._id,
            type: assignmentChanged
                ? "task-assigned"
                : "task-updated",
            title: assignmentChanged
                ? "Task Assigned to You"
                : "Task Updated",
            message: assignmentChanged
                ? `The task "${task.title}" has been assigned to you. Please review and accept it.`
                : `Admin updated your task "${task.title}". Please review the latest details.`,
            relatedTask: task._id,
            relatedProject: task.project,
            link: "/employee/tasks",
        });

        // Notify the previous employee if reassigned
        if (
            assignmentChanged &&
            previousEmployeeId !== newEmployeeId
        ) {
            await sendTaskNotification({
                recipient: previousEmployeeId,
                sender: req.user._id,
                type: "task-updated",
                title: "Task Reassigned",
                message:
                    `The task "${task.title}" has been reassigned to another employee.`,
                relatedTask: task._id,
                relatedProject: task.project,
                link: "/employee/tasks",
            });
        }

        // Record activity
        await recordTaskActivity({
            user: req.user._id,
            action: assignmentChanged
                ? "task-reassigned"
                : "task-updated",
            description: assignmentChanged
                ? `Admin reassigned task "${task.title}"`
                : `Admin updated task "${task.title}"`,
            entityType: "Task",
            entityId: task._id,
            ipAddress: req.ip,
            metadata: {
                taskTitle: task.title,
                assignedTo: task.assignedTo,
                project: task.project,
                updatedFields: Object.keys(updates),
            },
        });

        const updatedTask = await getPopulatedTask(task._id);

        return res.status(200).json({
            success: true,
            message: "Task updated successfully",
            task: updatedTask,
        });
    } catch (error) {
        next(error);
    }
};

// ========================================
// DELETE TASK (ADMIN)
// ========================================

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

        // Protect bug report history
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

        // Remove reminder records belonging to the deleted task
        try {
            await DeadlineReminder.deleteMany({
                task: task._id,
            });
        } catch (cleanupError) {
            console.error(
                "Deadline reminder cleanup failed:",
                cleanupError.message
            );
        }

        return res.status(200).json({
            success: true,
            message: "Task deleted successfully",
        });
    } catch (error) {
        next(error);
    }
};

// ========================================
// REASSIGN REJECTED TASK (ADMIN)
// ========================================

export const reassignRejectedTask = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { assignedTo } = req.body || {};

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid task ID",
            });
        }

        if (!mongoose.isValidObjectId(assignedTo)) {
            return res.status(400).json({
                success: false,
                message: "Please select a valid employee",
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

        // Validate project and new employee.
        const assignment = await validateProjectAssignment(
            task.project,
            assignedTo
        );

        // Important: stop if validation fails.
        if (!assignment.valid) {
            return res.status(400).json({
                success: false,
                message: assignment.message,
            });
        }

        const previousEmployeeId = task.assignedTo.toString();
        const newEmployeeId = assignedTo.toString();

        // Reset task workflow for the new assignment.
        task.assignedTo = assignedTo;
        task.acceptanceStatus = "pending";
        task.rejectionReason = "";
        task.status = "todo";
        task.progress = 0;

        await task.save();

        // Notify new employee
        await sendTaskNotification({
            recipient: newEmployeeId,
            sender: req.user._id,
            type: "task-assigned",
            title: "Task Reassigned",
            message:
                `The task "${task.title}" has been assigned to you. Please review and accept it.`,
            relatedTask: task._id,
            relatedProject: task.project,
            link: "/employee/tasks",
        });

        // Notify previous employee only if the employee changed
        if (previousEmployeeId !== newEmployeeId) {
            await sendTaskNotification({
                recipient: previousEmployeeId,
                sender: req.user._id,
                type: "task-updated",
                title: "Task Reassigned",
                message:
                    `The task "${task.title}" has been reassigned to another employee.`,
                relatedTask: task._id,
                relatedProject: task.project,
                link: "/employee/tasks",
            });
        }

        // Record activity
        await recordTaskActivity({
            user: req.user._id,
            action: "task-reassigned",
            description:
                `Admin reassigned "${task.title}" to another employee`,
            entityType: "Task",
            entityId: task._id,
            ipAddress: req.ip,
            metadata: {
                taskTitle: task.title,
                previousEmployee: previousEmployeeId,
                assignedTo: newEmployeeId,
                project: task.project,
            },
        });

        const updatedTask = await getPopulatedTask(task._id);

        return res.status(200).json({
            success: true,
            message: "Task reassigned successfully",
            task: updatedTask,
        });
    } catch (error) {
        next(error);
    }
};
