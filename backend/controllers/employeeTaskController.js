
import mongoose from "mongoose";

import Task from "../models/Task.js";

import { createNotification } from "../services/notificationService.js";
import { createActivity } from "../services/activityService.js";

// ========================================
// HELPER: FIND TASK OWNED BY EMPLOYEE
// ========================================

const findEmployeeTask = async (taskId, employeeId) => {
    return Task.findOne({
        _id: taskId,
        assignedTo: employeeId,
    });
};

// ========================================
// EMPLOYEE ACCEPTS A TASK
// ========================================

export const acceptTask = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid task ID",
            });
        }

        // Atomically accept only a task that is still pending
        const task = await Task.findOneAndUpdate(
            {
                _id: id,
                assignedTo: req.user._id,
                acceptanceStatus: "pending",
            },
            {
                $set: {
                    acceptanceStatus: "accepted",
                    rejectionReason: "",
                },
            },
            {
                new: true,
                runValidators: true,
            }
        );

        if (!task) {
            const existingTask = await findEmployeeTask(
                id,
                req.user._id
            );

            if (!existingTask) {
                return res.status(404).json({
                    success: false,
                    message: "Task not found or not assigned to you",
                });
            }

            return res.status(409).json({
                success: false,
                message: `This task has already been ${existingTask.acceptanceStatus}`,
            });
        }

        // Record activity
        try {
            await createActivity({
                user: req.user._id,
                action: "task-accepted",
                description: `${req.user.name} accepted task "${task.title}"`,
                entityType: "Task",
                entityId: task._id,
                ipAddress: req.ip,
                metadata: {
                    taskTitle: task.title,
                    assignedBy: task.assignedBy,
                },
            });
        } catch (activityError) {
            console.error(
                "Task acceptance activity logging failed:",
                activityError.message
            );
        }

        // Notify assigning Admin
        try {
            await createNotification({
                recipient: task.assignedBy,
                sender: req.user._id,
                type: "task-accepted",
                title: "Task Accepted",
                message: `${req.user.name} accepted the task: ${task.title}`,
                relatedTask: task._id,
                relatedProject: task.project,
                link: `/admin/tasks/${task._id}`,
            });
        } catch (notificationError) {
            console.error(
                "Task acceptance notification failed:",
                notificationError.message
            );
        }

        return res.status(200).json({
            success: true,
            message: "Task accepted successfully",
            task,
        });
    } catch (error) {
        next(error);
    }
};

// ========================================
// EMPLOYEE REJECTS A TASK
// ========================================

export const rejectTask = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { rejectionReason } = req.body || {};

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid task ID",
            });
        }

        if (
            typeof rejectionReason !== "string" ||
            !rejectionReason.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a rejection reason",
            });
        }

        const cleanReason = rejectionReason.trim();

        if (cleanReason.length > 500) {
            return res.status(400).json({
                success: false,
                message: "Rejection reason cannot exceed 500 characters",
            });
        }

        // Atomically reject only a pending task owned by this employee
        const task = await Task.findOneAndUpdate(
            {
                _id: id,
                assignedTo: req.user._id,
                acceptanceStatus: "pending",
            },
            {
                $set: {
                    acceptanceStatus: "rejected",
                    rejectionReason: cleanReason,
                },
            },
            {
                new: true,
                runValidators: true,
            }
        );

        if (!task) {
            const existingTask = await findEmployeeTask(
                id,
                req.user._id
            );

            if (!existingTask) {
                return res.status(404).json({
                    success: false,
                    message: "Task not found or not assigned to you",
                });
            }

            return res.status(409).json({
                success: false,
                message: `This task has already been ${existingTask.acceptanceStatus}`,
            });
        }

        // Record activity
        try {
            await createActivity({
                user: req.user._id,
                action: "task-rejected",
                description: `${req.user.name} rejected task "${task.title}"`,
                entityType: "Task",
                entityId: task._id,
                ipAddress: req.ip,
                metadata: {
                    taskTitle: task.title,
                    rejectionReason: task.rejectionReason,
                },
            });
        } catch (activityError) {
            console.error(
                "Task rejection activity logging failed:",
                activityError.message
            );
        }

        // Notify assigning Admin
        try {
            await createNotification({
                recipient: task.assignedBy,
                sender: req.user._id,
                type: "task-rejected",
                title: "Task Rejected",
                message: `${req.user.name} rejected the task: ${task.title}. Reason: ${task.rejectionReason}`,
                relatedTask: task._id,
                relatedProject: task.project,
                link: `/admin/tasks/${task._id}`,
            });
        } catch (notificationError) {
            console.error(
                "Task rejection notification failed:",
                notificationError.message
            );
        }

        return res.status(200).json({
            success: true,
            message: "Task rejected successfully",
            task,
        });
    } catch (error) {
        next(error);
    }
};

// ========================================
// GET LOGGED-IN EMPLOYEE'S TASKS
// ========================================

export const getMyTasks = async (req, res, next) => {
    try {
        const tasks = await Task.find({
            assignedTo: req.user._id,
        })
            .populate("project", "name projectCode status")
            .populate("assignedBy", "name email")
            .sort({ dueDate: 1 });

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
// UPDATE ACCEPTED TASK PROGRESS
// ========================================

export const updateMyTaskProgress = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { status, progress } = req.body || {};

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid task ID",
            });
        }

        const task = await findEmployeeTask(id, req.user._id);

        if (!task) {
            return res.status(404).json({
                success: false,
                message: "Task not found or not assigned to you",
            });
        }

        if (task.acceptanceStatus !== "accepted") {
            return res.status(403).json({
                success: false,
                message: "Please accept this task before updating progress",
            });
        }

        if (status === undefined && progress === undefined) {
            return res.status(400).json({
                success: false,
                message: "Please provide status or progress",
            });
        }

        const allowedStatuses = [
            "in-progress",
            "in-review",
            "completed",
            "blocked",
        ];

        if (
            status !== undefined &&
            (
                typeof status !== "string" ||
                !allowedStatuses.includes(status)
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid task status",
            });
        }

        let newProgress = task.progress;

        if (progress !== undefined) {
            newProgress = Number(progress);

            if (
                progress === null ||
                progress === "" ||
                !Number.isFinite(newProgress) ||
                newProgress < 0 ||
                newProgress > 100
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Progress must be between 0 and 100",
                });
            }
        }

        const newStatus = status ?? task.status;

        if (newStatus === "completed") {
            if (progress !== undefined && newProgress !== 100) {
                return res.status(400).json({
                    success: false,
                    message: "A completed task must have 100% progress",
                });
            }

            newProgress = 100;
        } else if (newProgress === 100) {
            return res.status(400).json({
                success: false,
                message: "Set status to completed when progress reaches 100%",
            });
        }

        const previousStatus = task.status;
        const previousProgress = task.progress;

        // Update only if the task still has the values we just checked
        const updatedTask = await Task.findOneAndUpdate(
            {
                _id: task._id,
                assignedTo: req.user._id,
                acceptanceStatus: "accepted",
                status: previousStatus,
                progress: previousProgress,
            },
            {
                $set: {
                    status: newStatus,
                    progress: newProgress,
                },
            },
            {
                new: true,
                runValidators: true,
            }
        );

        if (!updatedTask) {
            return res.status(409).json({
                success: false,
                message:
                    "This task was updated by another request. Please refresh and try again.",
            });
        }

        // Record activity when something changes
        if (
            previousStatus !== updatedTask.status ||
            previousProgress !== updatedTask.progress
        ) {
            try {
                await createActivity({
                    user: req.user._id,
                    action:
                        updatedTask.status === "completed"
                            ? "task-completed"
                            : "task-updated",
                    description: `${req.user.name} updated "${updatedTask.title}" to ${updatedTask.status} (${updatedTask.progress}%)`,
                    entityType: "Task",
                    entityId: updatedTask._id,
                    ipAddress: req.ip,
                    metadata: {
                        previousStatus,
                        newStatus: updatedTask.status,
                        previousProgress,
                        newProgress: updatedTask.progress,
                    },
                });
            } catch (activityError) {
                console.error(
                    "Task progress activity logging failed:",
                    activityError.message
                );
            }
        }

        // Notify Admin when task status changes
        if (previousStatus !== updatedTask.status) {
            try {
                await createNotification({
                    recipient: updatedTask.assignedBy,
                    sender: req.user._id,
                    type: "task-updated",
                    title: "Employee Updated Task",
                    message: `${req.user.name} changed "${updatedTask.title}" status to ${updatedTask.status}.`,
                    relatedTask: updatedTask._id,
                    relatedProject: updatedTask.project,
                    link: `/admin/tasks/${updatedTask._id}`,
                });
            } catch (notificationError) {
                console.error(
                    "Task update notification failed:",
                    notificationError.message
                );
            }
        }

        return res.status(200).json({
            success: true,
            message: "Task progress updated successfully",
            task: updatedTask,
        });
    } catch (error) {
        next(error);
    }
};