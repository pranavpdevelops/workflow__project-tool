
import mongoose from "mongoose";
import BugReport from "../models/BugReport.js";
import User from "../models/User.js";
import Project from "../models/Project.js";
import Task from "../models/Task.js";

import { createNotification } from "../services/notificationService.js";
import { createActivity } from "../services/activityService.js";

// Helper: validate enum values using the existing Mongoose model
const isValidEnum = (field, value) => {
    const allowedValues =
        BugReport.schema.path(field)?.enumValues || [];

    return allowedValues.length === 0 || allowedValues.includes(value);
};

// Helper: save activity without failing the main operation
const logBugActivity = async (user, description, bugId) => {
    try {
        await createActivity({
            user,
            action: "other",
            description,
            entityType: "System",
            entityId: bugId,
        });
    } catch (error) {
        console.error("Bug activity logging failed:", error.message);
    }
};

// Helper: send notification without failing the main operation
const sendBugNotification = async (data) => {
    try {
        await createNotification(data);
    } catch (error) {
        console.error("Bug notification failed:", error.message);
    }
};

// EMPLOYEE: Create a bug report
export const createBugReport = async (req, res, next) => {
    try {
        const {
            title,
            description,
            project,
            task,
            severity,
            steps,
            expected,
            actual,
        } = req.body;

        if (!title?.trim() || !description?.trim()) {
            return res.status(400).json({
                success: false,
                message: "Bug title and description are required",
            });
        }

        if (severity && !isValidEnum("severity", severity)) {
            return res.status(400).json({
                success: false,
                message: "Invalid bug severity",
            });
        }

        // Validate project if supplied
        let projectDocument = null;

        if (project) {
            if (!mongoose.Types.ObjectId.isValid(project)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid project ID",
                });
            }

            projectDocument = await Project.findById(project);

            if (!projectDocument) {
                return res.status(404).json({
                    success: false,
                    message: "Project not found",
                });
            }

            const isProjectMember =
                projectDocument.teamMembers.some(
                    (member) => member.toString() === req.user._id.toString()
                ) ||
                projectDocument.manager?.toString() === req.user._id.toString();

            if (!isProjectMember) {
                return res.status(403).json({
                    success: false,
                    message: "You are not a member of this project",
                });
            }
        }

        // Validate task if supplied
        let taskDocument = null;

        if (task) {
            if (!mongoose.Types.ObjectId.isValid(task)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid task ID",
                });
            }

            taskDocument = await Task.findById(task);

            if (!taskDocument) {
                return res.status(404).json({
                    success: false,
                    message: "Task not found",
                });
            }

            if (
                taskDocument.assignedTo.toString() !==
                req.user._id.toString()
            ) {
                return res.status(403).json({
                    success: false,
                    message: "You can only report bugs for your assigned tasks",
                });
            }

            if (
                project &&
                taskDocument.project.toString() !== project
            ) {
                return res.status(400).json({
                    success: false,
                    message: "The task does not belong to the selected project",
                });
            }
        }

        const bugReport = await BugReport.create({
            title: title.trim(),
            description: description.trim(),
            project: project || undefined,
            task: task || undefined,
            reportedBy: req.user._id,
            severity,
            steps,
            expected,
            actual,
        });

        // Notify Admin users
        const admins = await User.find({
            role: "admin",
            isActive: true,
        }).select("_id");

        for (const admin of admins) {
            await sendBugNotification({
                recipient: admin._id,
                sender: req.user._id,
                type: "bug-reported",
                title: "New Bug Report",
                message: `${req.user.name} reported a bug: ${bugReport.title}`,
                relatedTask: bugReport.task,
                relatedProject: bugReport.project,
                link: `/admin/bugs/${bugReport._id}`,
            });
        }

        await logBugActivity(
            req.user._id,
            `Reported a bug: ${bugReport.title}`,
            bugReport._id
        );

        res.status(201).json({
            success: true,
            message: "Bug report created successfully",
            bugReport,
        });
    } catch (error) {
        next(error);
    }
};

// EMPLOYEE: Get own bug reports
export const getMyBugReports = async (req, res, next) => {
    try {
        const bugReports = await BugReport.find({
            reportedBy: req.user._id,
        })
            .populate("project", "name projectCode")
            .populate("task", "title status")
            .populate("reportedBy", "name email")
            .populate("assignedTo", "name email")
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: bugReports.length,
            bugReports,
        });
    } catch (error) {
        next(error);
    }
};

// ADMIN: Get all bug reports
export const getAllBugReports = async (req, res, next) => {
    try {
        const bugReports = await BugReport.find()
            .populate("project", "name projectCode")
            .populate("task", "title status")
            .populate("reportedBy", "name email")
            .populate("assignedTo", "name email")
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: bugReports.length,
            bugReports,
        });
    } catch (error) {
        next(error);
    }
};

// ADMIN / EMPLOYEE: Get one bug report
export const getBugReportById = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid bug report ID",
            });
        }

        const bugReport = await BugReport.findById(id)
            .populate("project", "name projectCode")
            .populate("task", "title status")
            .populate("reportedBy", "name email")
            .populate("assignedTo", "name email");

        if (!bugReport) {
            return res.status(404).json({
                success: false,
                message: "Bug report not found",
            });
        }

        // Employees can only view reports they submitted
        if (
            req.user.role === "employee" &&
            bugReport.reportedBy._id.toString() !== req.user._id.toString()
        ) {
            return res.status(403).json({
                success: false,
                message: "You cannot access this bug report",
            });
        }

        res.status(200).json({
            success: true,
            bugReport,
        });
    } catch (error) {
        next(error);
    }
};

// ADMIN: Update bug report status, assignment and notes
export const updateBugReport = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { status, severity, assignedTo, adminNotes } = req.body;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid bug report ID",
            });
        }

        const bugReport = await BugReport.findById(id);

        if (!bugReport) {
            return res.status(404).json({
                success: false,
                message: "Bug report not found",
            });
        }

        if (status !== undefined) {
            if (!isValidEnum("status", status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid bug report status",
                });
            }

            bugReport.status = status;
        }

        if (severity !== undefined) {
            if (!isValidEnum("severity", severity)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid bug severity",
                });
            }

            bugReport.severity = severity;
        }

        if (adminNotes !== undefined) {
            bugReport.adminNotes = adminNotes;
        }

        if (assignedTo !== undefined) {
            if (!mongoose.Types.ObjectId.isValid(assignedTo)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid employee ID",
                });
            }

            const employee = await User.findOne({
                _id: assignedTo,
                role: "employee",
                isActive: true,
            });

            if (!employee) {
                return res.status(404).json({
                    success: false,
                    message: "Active employee not found",
                });
            }

            bugReport.assignedTo = employee._id;
        }

        await bugReport.save();

        // Notify the employee who reported the bug
        await sendBugNotification({
            recipient: bugReport.reportedBy,
            sender: req.user._id,
            type: "bug-updated",
            title: "Bug Report Updated",
            message: `Your bug report "${bugReport.title}" has been updated`,
            relatedTask: bugReport.task,
            relatedProject: bugReport.project,
            link: `/employee/bugs/${bugReport._id}`,
        });

        // Notify the assigned employee when assignment changes
        if (assignedTo) {
            await sendBugNotification({
                recipient: assignedTo,
                sender: req.user._id,
                type: "bug-updated",
                title: "Bug Assigned to You",
                message: `A bug has been assigned to you: ${bugReport.title}`,
                relatedTask: bugReport.task,
                relatedProject: bugReport.project,
                link: `/employee/bugs/${bugReport._id}`,
            });
        }

        await logBugActivity(
            req.user._id,
            `Updated bug report: ${bugReport.title}`,
            bugReport._id
        );

        res.status(200).json({
            success: true,
            message: "Bug report updated successfully",
            bugReport,
        });
    } catch (error) {
        next(error);
    }
};
