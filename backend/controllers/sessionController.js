
import mongoose from "mongoose";
import Session from "../models/Session.js";
import Activity from "../models/Activity.js";

// Admin: Get all user sessions
export const getAllSessions = async (req, res, next) => {
    try {
        // Automatically mark expired active sessions
        await Session.updateMany(
            {
                status: "active",
                expiresAt: { $lte: new Date() },
            },
            {
                $set: {
                    status: "expired",
                },
            }
        );

        const limit = Math.min(
            Math.max(parseInt(req.query.limit) || 100, 1),
            200
        );

        const filter = {};

        // Optional status filter
        const allowedStatuses = [
            "active",
            "logged-out",
            "revoked",
            "expired",
        ];

        if (
            req.query.status &&
            allowedStatuses.includes(req.query.status)
        ) {
            filter.status = req.query.status;
        }

        const sessions = await Session.find(filter)
            .populate("user", "name email role isActive")
            .sort({ lastActivityAt: -1 })
            .limit(limit);

        return res.status(200).json({
            success: true,
            count: sessions.length,
            sessions,
        });
    } catch (error) {
        next(error);
    }
};

// Admin: Revoke a user's active session
export const revokeSession = async (req, res, next) => {
    try {
        const { sessionId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(sessionId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid session ID",
            });
        }

        const session = await Session.findById(sessionId);

        if (!session) {
            return res.status(404).json({
                success: false,
                message: "Session not found",
            });
        }

        // Do not allow Admin to revoke their own current session
        if (
            String(session._id) === String(req.session._id)
        ) {
            return res.status(400).json({
                success: false,
                message: "You cannot revoke your current session.",
            });
        }

        if (session.status !== "active") {
            return res.status(400).json({
                success: false,
                message: `This session is already ${session.status}.`,
            });
        }

        if (session.expiresAt <= new Date()) {
            session.status = "expired";
            await session.save();

            return res.status(400).json({
                success: false,
                message: "This session has already expired.",
            });
        }

        session.status = "revoked";
        session.revokedAt = new Date();
        session.revokedReason = "Revoked by Admin";

        await session.save();

        // Record the revocation in Admin activity logs
        await Activity.create({
            user: req.user._id,
            action: "other",
            description: `Admin revoked a login session for user ${session.user}.`,
            entityType: "User",
            entityId: session.user,
            ipAddress: req.ip || "",
            metadata: {
                sessionId: session._id,
                actionType: "session-revoked",
            },
        });

        return res.status(200).json({
            success: true,
            message: "Session revoked successfully.",
            session,
        });
    } catch (error) {
        next(error);
    }
};
