
import mongoose from "mongoose";

import Task from "../models/Task.js";

import { createNotification } from "../services/notificationService.js";
import { createActivity } from "../services/activityService.js";

// Employee accepts an assigned task
export const acceptTask = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid task ID",
            });
        }

        const task = await Task.findOne({
            _id: id,
            assignedTo: req.user._id,
        });

        if (!task) {
            return res.status(404).json({
                success: false,
                message: "Task not found or not assigned to you",
            });
        }

        if (task.acceptanceStatus !== "pending") {
            return res.status(409).json({
                success: false,
                message: `This task has already been ${task.acceptanceStatus}`,
            });
        }

        task.acceptanceStatus = "accepted";
        task.rejectionReason = "";

        await task.save();

        // Record task acceptance activity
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

        // Notify the Admin who assigned the task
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

// Employee rejects an assigned task
export const rejectTask = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { rejectionReason } = req.body;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid task ID",
            });
        }

        if (
            !rejectionReason ||
            typeof rejectionReason !== "string" ||
            !rejectionReason.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a rejection reason",
            });
        }

        if (rejectionReason.trim().length > 500) {
            return res.status(400).json({
                success: false,
                message: "Rejection reason cannot exceed 500 characters",
            });
        }

        const task = await Task.findOne({
            _id: id,
            assignedTo: req.user._id,
        });

        if (!task) {
            return res.status(404).json({
                success: false,
                message: "Task not found or not assigned to you",
            });
        }

        if (task.acceptanceStatus !== "pending") {
            return res.status(409).json({
                success: false,
                message: `This task has already been ${task.acceptanceStatus}`,
            });
        }

        task.acceptanceStatus = "rejected";
        task.rejectionReason = rejectionReason.trim();

        await task.save();

        // Record task rejection activity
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

        // Notify the Admin who assigned the task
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

// Get tasks assigned to the logged-in employee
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

// Update progress of an accepted task
export const updateMyTaskProgress = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { status, progress } = req.body;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid task ID",
            });
        }

        const task = await Task.findOne({
            _id: id,
            assignedTo: req.user._id,
        });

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
            !allowedStatuses.includes(status)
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

        const newStatus = status || task.status;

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

        task.status = newStatus;
        task.progress = newProgress;

        await task.save();

        // Record activity when status or progress changes
        if (
            previousStatus !== task.status ||
            previousProgress !== task.progress
        ) {
            try {
                await createActivity({
                    user: req.user._id,
                    action:
                        task.status === "completed"
                            ? "task-completed"
                            : "task-updated",
                    description: `${req.user.name} updated "${task.title}" to ${task.status} (${task.progress}%)`,
                    entityType: "Task",
                    entityId: task._id,
                    ipAddress: req.ip,
                    metadata: {
                        previousStatus,
                        newStatus: task.status,
                        previousProgress,
                        newProgress: task.progress,
                    },
                });
            } catch (activityError) {
                console.error(
                    "Task progress activity logging failed:",
                    activityError.message
                );
            }
        }

        // Notify Admin when the task status changes
        if (previousStatus !== task.status) {
            try {
                await createNotification({
                    recipient: task.assignedBy,
                    sender: req.user._id,
                    type: "task-updated",
                    title: "Employee Updated Task",
                    message: `${req.user.name} changed "${task.title}" status to ${task.status}.`,
                    relatedTask: task._id,
                    relatedProject: task.project,
                    link: `/admin/tasks/${task._id}`,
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
            task,
        });
    } catch (error) {
        next(error);
    }
};
