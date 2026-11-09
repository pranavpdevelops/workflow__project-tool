
import mongoose from "mongoose";
import Activity from "../models/Activity.js";

// Admin: Get recent activities from all users
export const getAllActivities = async (req, res, next) => {
    try {
        const limit = Math.min(
            Math.max(parseInt(req.query.limit) || 50, 1),
            100
        );

        const activities = await Activity.find()
            .populate("user", "name email role")
            .sort({ createdAt: -1 })
            .limit(limit);

        res.status(200).json({
            success: true,
            count: activities.length,
            activities,
        });
    } catch (error) {
        next(error);
    }
};

// Employee: Get only their own activities
export const getMyActivities = async (req, res, next) => {
    try {
        const limit = Math.min(
            Math.max(parseInt(req.query.limit) || 20, 1),
            100
        );

        const activities = await Activity.find({
            user: req.user._id,
        })
            .populate("user", "name email role")
            .sort({ createdAt: -1 })
            .limit(limit);

        res.status(200).json({
            success: true,
            count: activities.length,
            activities,
        });
    } catch (error) {
        next(error);
    }
};

// Admin: Get activities of a particular employee
export const getEmployeeActivities = async (req, res, next) => {
    try {
        const { employeeId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(employeeId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid employee ID",
            });
        }

        const limit = Math.min(
            Math.max(parseInt(req.query.limit) || 20, 1),
            100
        );

        const activities = await Activity.find({
            user: employeeId,
        })
            .populate("user", "name email role")
            .sort({ createdAt: -1 })
            .limit(limit);

        res.status(200).json({
            success: true,
            count: activities.length,
            activities,
        });
    } catch (error) {
        next(error);
    }
};
