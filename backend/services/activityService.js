
import Activity from "../models/Activity.js";

// Create an activity record
export const createActivity = async ({
    user,
    action,
    description,
    entityType = "System",
    entityId = null,
    metadata = {},
    ipAddress = "",
}) => {
    try {
        // Validate required fields
        if (!user || !action || !description) {
            throw new Error(
                "User, action and description are required"
            );
        }

        // Save activity in MongoDB
        const activity = await Activity.create({
            user,
            action,
            description,
            entityType,
            entityId,
            metadata,
            ipAddress,
        });

        return activity;
    } catch (error) {
        console.error(
            "Activity creation failed:",
            error.message
        );

        throw error;
    }
};

// Get recent activities for a particular user
export const getUserActivities = async (
    userId,
    limit = 20
) => {
    try {
        return await Activity.find({
            user: userId,
        })
            .sort({ createdAt: -1 })
            .limit(limit)
            .populate("user", "name email role");
    } catch (error) {
        console.error(
            "User activity retrieval failed:",
            error.message
        );

        throw error;
    }
};

// Get recent activities across the system
export const getRecentActivities = async (limit = 50) => {
    try {
        return await Activity.find()
            .sort({ createdAt: -1 })
            .limit(limit)
            .populate("user", "name email role");
    } catch (error) {
        console.error(
            "Recent activity retrieval failed:",
            error.message
        );

        throw error;
    }
};
