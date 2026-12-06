
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

import User from "../models/User.js";
import Session from "../models/Session.js";

const ACTIVITY_UPDATE_INTERVAL = 5 * 60 * 1000;

const protect = async (req, res, next) => {
    try {
        // 1. Read the Authorization header
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Authentication required. Please log in.",
            });
        }

        // 2. Extract the JWT
        const token = authHeader.slice(7).trim();

        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Authentication token is missing.",
            });
        }

        if (!process.env.JWT_SECRET) {
            console.error("JWT_SECRET is not configured.");

            return res.status(500).json({
                success: false,
                message: "Server authentication configuration error.",
            });
        }

        // 3. Verify the JWT
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET,
            {
                algorithms: ["HS256"],
            }
        );

        // 4. Validate user ID and session ID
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
                message:
                    "Session is invalid or has been terminated. Please log in again.",
            });
        }

        // 6. Check session expiry
        if (
            !session.expiresAt ||
            session.expiresAt <= new Date()
        ) {
            if (session.status === "active") {
                await Session.updateOne(
                    {
                        _id: session._id,
                        status: "active",
                    },
                    {
                        $set: {
                            status: "expired",
                        },
                    }
                );
            }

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

        // 9. Update activity only when five minutes have passed
        const activityCutoff = new Date(
            Date.now() - ACTIVITY_UPDATE_INTERVAL
        );

        await Session.updateOne(
            {
                _id: session._id,
                status: "active",
                lastActivityAt: { $lte: activityCutoff },
            },
            {
                $set: {
                    lastActivityAt: new Date(),
                },
            }
        );

        // 10. Attach authenticated user and session
        req.user = user;
        req.session = session;

        next();
    } catch (error) {
        if (error.name === "TokenExpiredError") {
            return res.status(401).json({
                success: false,
                message:
                    "Authentication token has expired. Please log in again.",
            });
        }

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
