
import dotenv from "dotenv";
import connectDB from "../config/db.js";
import User from "../models/User.js";

dotenv.config();

const seedAdmin = async () => {
    try {
        // Connect to MongoDB
        await connectDB();

        // Read admin details from environment variables
        const name = process.env.ADMIN_NAME;
        const email = process.env.ADMIN_EMAIL;
        const password = process.env.ADMIN_PASSWORD;

        // Check required environment variables
        if (!name || !email || !password) {
            throw new Error("Admin environment variables are missing");
        }

        if (password.length < 8) {
            throw new Error("Admin password must be at least 8 characters");
        }

        // Check whether admin already exists
        const existingAdmin = await User.findOne({
            email: email.toLowerCase(),
        });

        if (existingAdmin) {
            console.log("Admin account already exists.");
            return;
        }

        // Create admin account
        const admin = await User.create({
            name,
            email,
            password,
            role: "admin",
            isActive: true,
        });

        console.log("Admin created successfully!");
        console.log("Admin Email:", admin.email);
    } catch (error) {
        console.error("Admin creation failed:", error.message);
        process.exitCode = 1;
    } finally {
        // Close MongoDB connection
        await User.db.close();
    }
};

seedAdmin();
