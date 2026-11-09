
import mongoose from "mongoose";
import BugReport from "../models/BugReport.js";
import { createNotification } from "../services/notificationService.js";
import { createActivity } from "../services/activityService.js";

// Employee: View bugs assigned to them
export const getAssignedBugs = async (req, res, next) => {
    try {
        const bugs = await BugReport.find({
            assignedTo: req.user._id,
        })
            .populate("project", "name projectCode")
            .populate("reportedBy", "name email")
            .populate("assignedTo", "name email")
            .sort({ updatedAt: -1 });

        res.status(200).json({
            success: true,
            count: bugs.length,
            bugs,
        });
    } catch (error) {
        next(error);
    }
};

// Employee: Add an investigation update
export const addBugUpdate = async (req, res, next) => {
    try {
        const { message } = req.body;

        if (!message || !message.trim()) {
            return res.status(400).json({
                success: false,
                message: "Update message is required",
            });
        }

        if (message.trim().length > 2000) {
            return res.status(400).json({
                success: false,
                message: "Update message cannot exceed 2000 characters",
            });
        }

        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid bug report ID",
            });
        }

        const bug = await BugReport.findOne({
            _id: req.params.id,
            assignedTo: req.user._id,
        });

        if (!bug) {
            return res.status(404).json({
                success: false,
                message: "Assigned bug report not found",
            });
        }

        if (["resolved", "closed"].includes(bug.status)) {
            return res.status(400).json({
                success: false,
                message: "This bug report is already resolved or closed",
            });
        }

        bug.employeeUpdates.push({
            message: message.trim(),
            updatedBy: req.user._id,
        });

        await bug.save();

        // Notify the Admin who assigned the bug, if available
        try {
            const Notification = (await import("../models/Notification.js")).default;

            const admins = await Notification.distinct("recipient", {
                relatedProject: bug.project,
            });

            // Notify the reporting Admins is handled by the fallback below.
            // This lookup avoids depending on a particular Admin assignment.
            const User = (await import("../models/User.js")).default;
            const activeAdmins = await User.find({
                role: "admin",
                isActive: true,
            }).select("_id");

            await Promise.all(
                activeAdmins.map((admin) =>
                    createNotification({
                        recipient: admin._id,
                        sender: req.user._id,
                        type: "bug-updated",
                        title: "Bug Investigation Updated",
                        message: `An employee updated bug: ${bug.title}`,
                    })
                )
            );
        } catch (notificationError) {
            console.error("Bug update notification failed:", notificationError.message);
        }

        await createActivity({
            user: req.user._id,
            action: "other",
            description: `Added an investigation update to: ${bug.title}`,
            entityType: "BugReport",
            entityId: bug._id,
            ipAddress: req.ip,
        });

        res.status(200).json({
            success: true,
            message: "Bug update added successfully",
            bug,
        });
    } catch (error) {
        next(error);
    }
};
