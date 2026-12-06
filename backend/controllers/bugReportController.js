
import mongoose from "mongoose";
import BugReport from "../models/BugReport.js";
import User from "../models/User.js";
import Project from "../models/Project.js";
import Task from "../models/Task.js";

import { createNotification } from "../services/notificationService.js";
import { createActivity } from "../services/activityService.js";

// ========================================
// VALIDATION HELPERS
// ========================================

const isValidEnum = (field, value) => {
    const allowedValues =
        BugReport.schema.path(field)?.enumValues || [];

    return allowedValues.includes(value);
};

const isValidText = (value, maxLength) => {
    return (
        typeof value === "string" &&
        value.trim().length > 0 &&
        value.trim().length <= maxLength
    );
};

// ========================================
// ACTIVITY LOGGING
// ========================================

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
        console.error(
            "Bug activity logging failed:",
            error.message
        );
    }
};

// ========================================
// NOTIFICATION HELPER
// ========================================

const sendBugNotification = async (data) => {
    try {
        await createNotification(data);
    } catch (error) {
        console.error(
            "Bug notification failed:",
            error.message
        );
    }
};

// ========================================
// EMPLOYEE: CREATE BUG REPORT
// ========================================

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
        } = req.body || {};

        // Validate title
        if (!isValidText(title, 150)) {
            return res.status(400).json({
                success: false,
                message:
                    "Bug title is required and must not exceed 150 characters",
            });
        }

        // Validate description
        if (!isValidText(description, 5000)) {
            return res.status(400).json({
                success: false,
                message:
                    "Bug description is required and must not exceed 5000 characters",
            });
        }

        // Validate project ID
        if (
            !project ||
            !mongoose.Types.ObjectId.isValid(project)
        ) {
            return res.status(400).json({
                success: false,
                message: "A valid project ID is required",
            });
        }

        // Validate severity
        if (
            severity !== undefined &&
            !isValidEnum("severity", severity)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid bug severity",
            });
        }

        // Validate optional text fields
        const optionalTextFields = [
            { name: "steps", value: steps, max: 5000 },
            { name: "expected", value: expected, max: 3000 },
            { name: "actual", value: actual, max: 3000 },
        ];

        for (const field of optionalTextFields) {
            if (
                field.value !== undefined &&
                (
                    typeof field.value !== "string" ||
                    field.value.length > field.max
                )
            ) {
                return res.status(400).json({
                    success: false,
                    message:
                        `${field.name} must be text and cannot exceed ${field.max} characters`,
                });
            }
        }

        // --------------------------------
        // Validate project membership
        // --------------------------------

        const projectDocument = await Project.findById(project);

        if (!projectDocument) {
            return res.status(404).json({
                success: false,
                message: "Project not found",
            });
        }

        const employeeId = req.user._id.toString();

        const isProjectMember =
            (projectDocument.teamMembers || []).some(
                (member) =>
                    member.toString() === employeeId
            ) ||
            projectDocument.manager?.toString() === employeeId;

        if (!isProjectMember) {
            return res.status(403).json({
                success: false,
                message:
                    "You are not a member of this project",
            });
        }

        // --------------------------------
        // Validate optional task
        // --------------------------------

        let taskDocument = null;

        if (
            task !== undefined &&
            task !== null &&
            task !== ""
        ) {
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
                taskDocument.project?.toString() !==
                projectDocument._id.toString()
            ) {
                return res.status(400).json({
                    success: false,
                    message:
                        "The task does not belong to the selected project",
                });
            }

            if (
                taskDocument.assignedTo?.toString() !==
                employeeId
            ) {
                return res.status(403).json({
                    success: false,
                    message:
                        "You can only report bugs for your assigned tasks",
                });
            }
        }

        // --------------------------------
        // Create bug report
        // --------------------------------

        const bugReport = await BugReport.create({
            title: title.trim(),
            description: description.trim(),
            project: projectDocument._id,
            task: taskDocument?._id || null,
            reportedBy: req.user._id,
            severity: severity || "medium",
            steps: steps?.trim() || "",
            expected: expected?.trim() || "",
            actual: actual?.trim() || "",
        });

        // --------------------------------
        // Notify active administrators
        // --------------------------------

        const admins = await User.find({
            role: "admin",
            isActive: true,
        }).select("_id");

        await Promise.all(
            admins.map((admin) =>
                sendBugNotification({
                    recipient: admin._id,
                    sender: req.user._id,
                    type: "bug-reported",
                    title: "New Bug Report",
                    message:
                        `${req.user.name} reported a bug: ${bugReport.title}`,
                    relatedTask: bugReport.task,
                    relatedProject: bugReport.project,
                    link: `/admin/bugs/${bugReport._id}`,
                })
            )
        );

        // --------------------------------
        // Log activity
        // --------------------------------

        await logBugActivity(
            req.user._id,
            `Reported a bug: ${bugReport.title}`,
            bugReport._id
        );

        return res.status(201).json({
            success: true,
            message: "Bug report created successfully",
            bugReport,
        });

    } catch (error) {
        next(error);
    }
};

// ========================================
// EMPLOYEE: GET OWN BUG REPORTS
// ========================================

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

        return res.status(200).json({
            success: true,
            count: bugReports.length,
            bugReports,
        });

    } catch (error) {
        next(error);
    }
};

// ========================================
// ADMIN: GET ALL BUG REPORTS
// ========================================

export const getAllBugReports = async (req, res, next) => {
    try {
        const bugReports = await BugReport.find()
            .populate("project", "name projectCode")
            .populate("task", "title status")
            .populate("reportedBy", "name email")
            .populate("assignedTo", "name email")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: bugReports.length,
            bugReports,
        });

    } catch (error) {
        next(error);
    }
};

// ========================================
// ADMIN / EMPLOYEE: GET ONE BUG REPORT
// ========================================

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

        // Employees can view bugs they reported
        // or bugs assigned to them.
        if (req.user.role === "employee") {
            const reportedById =
                bugReport.reportedBy?._id?.toString() ||
                bugReport.reportedBy?.toString();

            const assignedToId =
                bugReport.assignedTo?._id?.toString() ||
                bugReport.assignedTo?.toString();

            const employeeId = req.user._id.toString();

            const canAccess =
                reportedById === employeeId ||
                assignedToId === employeeId;

            if (!canAccess) {
                return res.status(403).json({
                    success: false,
                    message:
                        "You cannot access this bug report",
                });
            }
        }

        return res.status(200).json({
            success: true,
            bugReport,
        });

    } catch (error) {
        next(error);
    }
};

// ========================================
// ADMIN: UPDATE BUG REPORT
// ========================================

export const updateBugReport = async (req, res, next) => {
    try {
        const { id } = req.params;

        const {
            status,
            severity,
            assignedTo,
            adminNotes,
        } = req.body || {};

        // Validate bug ID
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

        const previousStatus = bugReport.status;

        const previousAssignedTo =
            bugReport.assignedTo?.toString() || null;

        // --------------------------------
        // Update status
        // --------------------------------

        if (status !== undefined) {
            if (!isValidEnum("status", status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid bug report status",
                });
            }

            bugReport.status = status;

            if (
                status === "resolved" &&
                previousStatus !== "resolved"
            ) {
                bugReport.resolvedAt = new Date();
            } else if (
                status !== "resolved" &&
                previousStatus === "resolved"
            ) {
                bugReport.resolvedAt = null;
            }
        }

        // --------------------------------
        // Update severity
        // --------------------------------

        if (severity !== undefined) {
            if (!isValidEnum("severity", severity)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid bug severity",
                });
            }

            bugReport.severity = severity;
        }

        // --------------------------------
        // Update admin notes
        // --------------------------------

        if (adminNotes !== undefined) {
            if (
                typeof adminNotes !== "string" ||
                adminNotes.length > 5000
            ) {
                return res.status(400).json({
                    success: false,
                    message:
                        "Admin notes must be text and cannot exceed 5000 characters",
                });
            }

            bugReport.adminNotes = adminNotes.trim();
        }

        // ========================================
        // ASSIGN OR UNASSIGN EMPLOYEE
        // ========================================

        if (assignedTo !== undefined) {
            if (
                assignedTo === null ||
                assignedTo === ""
            ) {
                bugReport.assignedTo = null;

            } else {
                if (!mongoose.Types.ObjectId.isValid(assignedTo)) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid employee ID",
                    });
                }

                // Check employee exists and is active
                const employee = await User.findOne({
                    _id: assignedTo,
                    role: "employee",
                    isActive: true,
                }).select("_id");

                if (!employee) {
                    return res.status(404).json({
                        success: false,
                        message: "Active employee not found",
                    });
                }

                // Get bug's project
                const projectDocument = await Project.findById(
                    bugReport.project
                ).select("teamMembers");

                if (!projectDocument) {
                    return res.status(404).json({
                        success: false,
                        message: "Bug report project not found",
                    });
                }

                // Verify employee belongs to the project
                const isProjectMember = (
                    projectDocument.teamMembers || []
                ).some(
                    (member) =>
                        member.toString() === employee._id.toString()
                );

                if (!isProjectMember) {
                    return res.status(400).json({
                        success: false,
                        message:
                            "You can only assign bugs to employees who belong to this project",
                    });
                }

                bugReport.assignedTo = employee._id;
            }
        }

        // --------------------------------
        // Detect changes
        // --------------------------------

        const newAssignedTo =
            bugReport.assignedTo?.toString() || null;

        const assignmentChanged =
            previousAssignedTo !== newAssignedTo;

        const statusChanged =
            previousStatus !== bugReport.status;

        const hasChanges =
            assignmentChanged ||
            statusChanged ||
            severity !== undefined ||
            adminNotes !== undefined;

        // --------------------------------
        // Save changes
        // --------------------------------

        await bugReport.save();

        // --------------------------------
        // Notify reporter
        // --------------------------------

        if (hasChanges) {
            await sendBugNotification({
                recipient: bugReport.reportedBy,
                sender: req.user._id,
                type: "bug-updated",
                title: "Bug Report Updated",
                message:
                    `Your bug report "${bugReport.title}" has been updated`,
                relatedTask: bugReport.task,
                relatedProject: bugReport.project,
                link: `/employee/bugs/${bugReport._id}`,
            });
        }

        // --------------------------------
        // Notify newly assigned employee
        // --------------------------------

        if (assignmentChanged && newAssignedTo) {
            await sendBugNotification({
                recipient: bugReport.assignedTo,
                sender: req.user._id,
                type: "bug-updated",
                title: "Bug Assigned to You",
                message:
                    `A bug has been assigned to you: ${bugReport.title}`,
                relatedTask: bugReport.task,
                relatedProject: bugReport.project,
                link: `/employee/bugs/${bugReport._id}`,
            });
        }

        // --------------------------------
        // Log activity
        // --------------------------------

        if (hasChanges) {
            await logBugActivity(
                req.user._id,
                `Updated bug report: ${bugReport.title}`,
                bugReport._id
            );
        }

        return res.status(200).json({
            success: true,
            message: "Bug report updated successfully",
            bugReport,
        });

    } catch (error) {
        next(error);
    }
};
