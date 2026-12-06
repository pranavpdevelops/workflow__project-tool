
import "dotenv/config";
import mongoose from "mongoose";
import User from "../models/User.js";

const seedAdmin = async () => {
    try {
        // Validate environment variables
        const mongoUri =
            process.env.MONGO_URI || process.env.MONGODB_URI;

        const adminName = process.env.ADMIN_NAME?.trim();
        const adminEmail = process.env.ADMIN_EMAIL
            ?.trim()
            .toLowerCase();
        const adminPassword = process.env.ADMIN_PASSWORD;

        if (!mongoUri) {
            throw new Error("MONGO_URI is missing from backend .env");
        }

        if (!adminName || !adminEmail || !adminPassword) {
            throw new Error(
                "ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD are required in backend .env"
            );
        }

        if (adminPassword.length < 8) {
            throw new Error(
                "Admin password must contain at least 8 characters."
            );
        }

        if (Buffer.byteLength(adminPassword, "utf8") > 72) {
            throw new Error(
                "Admin password cannot exceed 72 UTF-8 bytes."
            );
        }

        // Connect to MongoDB
        await mongoose.connect(mongoUri);
        console.log("MongoDB connected.");

        // Check whether the Admin already exists
        const existingUser = await User.findOne({
            email: adminEmail,
        });

        if (existingUser) {
            if (existingUser.role !== "admin") {
                throw new Error(
                    "This email already belongs to a non-admin account. Use a different ADMIN_EMAIL."
                );
            }

            // Verify an existing Admin without changing their password
            if (existingUser.isEmailVerified !== true) {
                existingUser.isEmailVerified = true;
                await existingUser.save();
            }

            console.log("Admin account already exists.");
            console.log("Admin email verification confirmed.");
            return;
        }

        // Create the initial Admin account
        const admin = await User.create({
            name: adminName,
            email: adminEmail,
            password: adminPassword,
            role: "admin",
            isActive: true,
            isEmailVerified: true,
            isPasswordSetupComplete: true,
        });

        console.log("Admin account created successfully.");
        console.log("Admin email:", admin.email);
        console.log("Admin email verified: Yes");
    } catch (error) {
        console.error("Admin seeding failed:", error.message);
        process.exitCode = 1;
    } finally {
        if (mongoose.connection.readyState !== 0) {
            await mongoose.disconnect();
            console.log("MongoDB disconnected.");
        }
    }
};

seedAdmin();
