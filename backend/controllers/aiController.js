
import Task from "../models/Task.js";
import { generateAIResponse } from "../services/aiService.js";

// Send a message to WorkFlow AI
export const chatWithAI = async (req, res, next) => {
    try {
        const { message, history = [] } = req.body;

        if (!message || typeof message !== "string" || !message.trim()) {
            return res.status(400).json({
                success: false,
                message: "Please enter a message.",
            });
        }

        if (message.length > 4000) {
            return res.status(400).json({
                success: false,
                message: "Message cannot exceed 4000 characters.",
            });
        }

        if (!Array.isArray(history) || history.length > 10) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation history.",
            });
        }

        const validHistory = history.filter(
            (item) =>
                item &&
                ["user", "assistant"].includes(item.role) &&
                typeof item.content === "string"
        );

        const reply = await generateAIResponse(
            message.trim(),
            validHistory,
            req.user.role
        );

        return res.status(200).json({
            success: true,
            reply,
        });
    } catch (error) {
        next(error);
    }
};

// Generate AI insights using real task data
export const getTaskInsights = async (req, res, next) => {
    try {
        const isAdmin = req.user.role === "admin";

        // Admin sees all tasks.
        // Employee sees only their assigned tasks.
        const filter = isAdmin
            ? {}
            : { assignedTo: req.user._id };

        const tasks = await Task.find(filter)
            .populate("project", "name projectCode status")
            .populate("assignedTo", "name email designation")
            .sort({ dueDate: 1 })
            .limit(200)
            .lean();

        const now = new Date();

        const totalTasks = tasks.length;

        const completedTasks = tasks.filter(
            (task) => task.status === "completed"
        );

        const overdueTasks = tasks.filter(
            (task) =>
                task.status !== "completed" &&
                new Date(task.dueDate) < now
        );

        const pendingAcceptance = tasks.filter(
            (task) => task.acceptanceStatus === "pending"
        );

        const blockedTasks = tasks.filter(
            (task) => task.status === "blocked"
        );

        const averageProgress = totalTasks
            ? Math.round(
                tasks.reduce(
                    (total, task) => total + task.progress,
                    0
                ) / totalTasks
            )
            : 0;

        const taskData = tasks.map((task) => ({
            title: task.title,
            project: task.project?.name || "Unknown Project",
            assignedTo: task.assignedTo?.name || "Unknown Employee",
            status: task.status,
            priority: task.priority,
            progress: task.progress,
            acceptanceStatus: task.acceptanceStatus,
            dueDate: task.dueDate,
            overdue:
                task.status !== "completed" &&
                new Date(task.dueDate) < now,
        }));

        const statistics = {
            totalTasks,
            completedTasks: completedTasks.length,
            overdueTasks: overdueTasks.length,
            pendingAcceptance: pendingAcceptance.length,
            blockedTasks: blockedTasks.length,
            averageProgress,
        };

        if (totalTasks === 0) {
            return res.status(200).json({
                success: true,
                statistics,
                reply: "There are no assigned tasks available to analyze yet.",
            });
        }

        const prompt = `
You are WorkFlow AI, an intelligent project management assistant.

Analyze the following task information from the WorkFlow system.

Current user role: ${req.user.role}

Task statistics:
${JSON.stringify(statistics, null, 2)}

Task details:
${JSON.stringify(taskData, null, 2)}

Provide a useful analysis containing:

1. Overall task progress.
2. Important completed work.
3. Overdue and blocked tasks that need attention.
4. High and critical priority tasks.
5. Pending task acceptance.
6. Practical recommendations to improve productivity.

Use simple English and clear headings.
Give specific recommendations based on the supplied data.
Do not invent tasks, employees, dates, or statistics.
Do not expose private employee information unnecessarily.
`;

        const reply = await generateAIResponse(
            prompt,
            [],
            req.user.role
        );

        return res.status(200).json({
            success: true,
            statistics,
            reply,
        });
    } catch (error) {
        next(error);
    }
};
