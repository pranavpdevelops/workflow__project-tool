
import dotenv from "dotenv";

import connectDB from "../config/db.js";
import User from "../models/User.js";
import { createActivity } from "../services/activityService.js";

dotenv.config();

const testActivity = async () => {
    try {
        await connectDB();

        const admin = await User.findOne({
            role: "admin",
            isActive: true,
        });

        if (!admin) {
            throw new Error("Active Admin account not found");
        }

        const activity = await createActivity({
            user: admin._id,
            action: "other",
            description: "WorkFlow activity logging service test",
            entityType: "System",
            metadata: {
                test: true,
                source: "testActivity.js",
            },
        });

        console.log("Activity created successfully!");
        console.log("Activity ID:", activity._id);
        console.log("Description:", activity.description);
    } catch (error) {
        console.error("Activity test failed:", error.message);
        process.exitCode = 1;
    } finally {
        await User.db.close();
    }
};

testActivity();
