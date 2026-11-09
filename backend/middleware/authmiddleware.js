
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

import User from "../models/User.js";
import Session from "../models/Session.js";

const protect = async (req, res, next) => {
    try {
        // 1. Check Authorization header
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Authentication required. Please log in.",
            });
        }

        // 2. Extract JWT token
        const token = authHeader.split(" ")[1];

        if (!process.env.JWT_SECRET) {
            console.error("JWT_SECRET is missing.");

            return res.status(500).json({
                success: false,
                message: "Server authentication configuration error.",
            });
        }

        // 3. Verify JWT
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        // 4. Check user ID and session ID
        if (
            !decoded.id ||
            !decoded.sid ||
            !mongoose.Types.ObjectId.isValid(decoded.id) ||
            !mongoose.Types.ObjectId.isValid(decoded.sid)
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid authentication token or session.",
            });
        }

        // 5. Find the active session
        const session = await Session.findOne({
            _id: decoded.sid,
            user: decoded.id,
            status: "active",
        });

        if (!session) {
            return res.status(401).json({
                success: false,
                message: "Session is invalid or has been terminated. Please log in again.",
            });
        }

        // 6. Check session expiry
        if (session.expiresAt <= new Date()) {
            session.status = "expired";
            await session.save();

            return res.status(401).json({
                success: false,
                message: "Your session has expired. Please log in again.",
            });
        }

        // 7. Find the user
        const user = await User.findById(decoded.id);

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "User account not found.",
            });
        }

        // 8. Check whether the account is active
        if (!user.isActive) {
            return res.status(403).json({
                success: false,
                message: "Your account has been deactivated.",
            });
        }

        // 9. Update last activity time
        session.lastActivityAt = new Date();
        await session.save();

        // 10. Attach user and session to request
        req.user = user;
        req.session = session;

        next();
    } catch (error) {
        // Handle expired JWT
        if (error.name === "TokenExpiredError") {
            return res.status(401).json({
                success: false,
                message: "Authentication token has expired. Please log in again.",
            });
        }

        // Handle invalid JWT
        if (error.name === "JsonWebTokenError") {
            return res.status(401).json({
                success: false,
                message: "Invalid authentication token.",
            });
        }

        console.error("Authentication error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Authentication failed due to a server error.",
        });
    }
};

export default protect;
