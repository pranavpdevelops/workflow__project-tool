
import mongoose from "mongoose";

import BugReport from "../models/BugReport.js";
import User from "../models/User.js";

import { createNotification } from "../services/notificationService.js";
import { createActivity } from "../services/activityService.js";

// ========================================
// VALIDATION HELPERS
// ========================================

const isValidEmployeeId = (user) => {
    return (
        user &&
        user.role === "employee" &&
        mongoose.Types.ObjectId.isValid(user._id)
    );
};

// ========================================
// EMPLOYEE: VIEW ASSIGNED BUGS
// ========================================

export const getAssignedBugs = async (req, res, next) => {
    try {
        if (!isValidEmployeeId(req.user)) {
            return res.status(403).json({
                success: false,
                message: "Employee access denied",
            });
        }

        const bugs = await BugReport.find({
            assignedTo: req.user._id,
        })
            .populate("project", "name projectCode")
            .populate("reportedBy", "name email")
            .populate("assignedTo", "name email")
            .sort({ updatedAt: -1 })
            .lean();

        return res.status(200).json({
            success: true,
            count: bugs.length,
            bugs,
        });

    } catch (error) {
        next(error);
    }
};

// ========================================
// EMPLOYEE: ADD INVESTIGATION UPDATE
// ========================================

export const addBugUpdate = async (req, res, next) => {
    try {
        // --------------------------------
        // Validate employee
        // --------------------------------

        if (!isValidEmployeeId(req.user)) {
            return res.status(403).json({
                success: false,
                message: "Employee access denied",
            });
        }

        // --------------------------------
        // Validate bug ID
        // --------------------------------

        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid bug report ID",
            });
        }

        // --------------------------------
        // Validate request body
        // --------------------------------

        const { message } = req.body || {};

        if (
            typeof message !== "string" ||
            !message.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Update message is required",
            });
        }

        const cleanMessage = message.trim();

        if (cleanMessage.length > 2000) {
            return res.status(400).json({
                success: false,
                message:
                    "Update message cannot exceed 2000 characters",
            });
        }

        // --------------------------------
        // Find bug assigned to employee
        // --------------------------------

        const bug = await BugReport.findOne({
            _id: id,
            assignedTo: req.user._id,
        });

        if (!bug) {
            return res.status(404).json({
                success: false,
                message: "Assigned bug report not found",
            });
        }

        // --------------------------------
        // Prevent closed bug updates
        // --------------------------------

        if (
            ["resolved", "closed"].includes(bug.status)
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "This bug report is already resolved or closed",
            });
        }

        // --------------------------------
        // Validate employeeUpdates array
        // --------------------------------

        if (!Array.isArray(bug.employeeUpdates)) {
            bug.employeeUpdates = [];
        }

        if (bug.employeeUpdates.length >= 100) {
            return res.status(400).json({
                success: false,
                message:
                    "Maximum investigation updates reached for this bug report",
            });
        }

        // --------------------------------
        // Add investigation update
        // --------------------------------

        bug.employeeUpdates.push({
            message: cleanMessage,
            updatedBy: req.user._id,
        });

        await bug.save();

        // ========================================
        // NOTIFY ACTIVE ADMINS
        // ========================================

        try {
            const activeAdmins = await User.find({
                role: "admin",
                isActive: true,
            }).select("_id");

            await Promise.allSettled(
                activeAdmins.map((admin) =>
                    createNotification({
                        recipient: admin._id,
                        sender: req.user._id,
                        type: "bug-updated",
                        title: "Bug Investigation Updated",
                        message:
                            `${req.user.name} added an investigation update to: ${bug.title}`,
                        relatedProject: bug.project,
                        link: "/admin/bugs",
                    })
                )
            );

        } catch (notificationError) {
            console.error(
                "Bug update notification failed:",
                notificationError.message
            );
        }

        // ========================================
        // RECORD ACTIVITY
        // ========================================

        try {
            await createActivity({
                user: req.user._id,
                action: "other",
                description:
                    `${req.user.name} added an investigation update to: ${bug.title}`,
                entityType: "BugReport",
                entityId: bug._id,
                ipAddress: req.ip,
            });

        } catch (activityError) {
            console.error(
                "Bug update activity logging failed:",
                activityError.message
            );
        }

        // ========================================
        // RESPONSE
        // ========================================

        return res.status(200).json({
            success: true,
            message: "Bug update added successfully",
            bug,
        });

    } catch (error) {
        next(error);
    }
};
