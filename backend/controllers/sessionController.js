
import mongoose from "mongoose";

import Session from "../models/Session.js";
import Activity from "../models/Activity.js";

// ========================================
// ADMIN: GET ALL USER SESSIONS
// ========================================

export const getAllSessions = async (req, res, next) => {
    try {
        const now = new Date();

        // Automatically mark expired active sessions.
        await Session.updateMany(
            {
                status: "active",
                expiresAt: { $lte: now },
            },
            {
                $set: {
                    status: "expired",
                },
            }
        );

        // Validate pagination limit.
        const requestedLimit = Number.parseInt(
            req.query.limit,
            10
        );

        const limit = Math.min(
            Math.max(
                Number.isNaN(requestedLimit)
                    ? 100
                    : requestedLimit,
                1
            ),
            200
        );

        const filter = {};

        // Validate optional status filter.
        const allowedStatuses = [
            "active",
            "logged-out",
            "revoked",
            "expired",
        ];

        if (req.query.status) {
            if (!allowedStatuses.includes(req.query.status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid session status filter",
                });
            }

            filter.status = req.query.status;
        }

        const sessions = await Session.find(filter)
            .populate("user", "name email role isActive")
            .sort({ lastActivityAt: -1 })
            .limit(limit)
            .lean();

        return res.status(200).json({
            success: true,
            count: sessions.length,
            sessions,
        });

    } catch (error) {
        next(error);
    }
};

// ========================================
// ADMIN: REVOKE A USER SESSION
// ========================================

export const revokeSession = async (req, res, next) => {
    try {
        const { sessionId } = req.params;

        // Validate session ID.
        if (
            typeof sessionId !== "string" ||
            !mongoose.Types.ObjectId.isValid(sessionId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid session ID",
            });
        }

        // Validate current Admin session.
        if (!req.session?._id) {
            return res.status(401).json({
                success: false,
                message: "Active session information is required",
            });
        }

        // Find target session.
        const existingSession = await Session.findById(
            sessionId
        );

        if (!existingSession) {
            return res.status(404).json({
                success: false,
                message: "Session not found",
            });
        }

        // Prevent Admin from revoking their own current session.
        if (
            existingSession._id.toString() ===
            req.session._id.toString()
        ) {
            return res.status(400).json({
                success: false,
                message: "You cannot revoke your current session.",
            });
        }

        // Check current session status.
        if (existingSession.status !== "active") {
            return res.status(400).json({
                success: false,
                message: `This session is already ${existingSession.status}.`,
            });
        }

        const now = new Date();

        // Handle expired sessions.
        if (existingSession.expiresAt <= now) {
            await Session.updateOne(
                {
                    _id: existingSession._id,
                    status: "active",
                    expiresAt: { $lte: now },
                },
                {
                    $set: {
                        status: "expired",
                    },
                }
            );

            return res.status(400).json({
                success: false,
                message: "This session has already expired.",
            });
        }

        // ========================================
        // ATOMIC SESSION REVOCATION
        // ========================================

        // Only one request can successfully revoke
        // this active, unexpired session.
        const revokedSession = await Session.findOneAndUpdate(
            {
                _id: existingSession._id,
                status: "active",
                expiresAt: { $gt: now },
            },
            {
                $set: {
                    status: "revoked",
                    revokedAt: now,
                    revokedReason: "Revoked by Admin",
                },
            },
            {
                new: true,
                runValidators: true,
            }
        );

        if (!revokedSession) {
            return res.status(409).json({
                success: false,
                message:
                    "This session has already changed or expired. Refresh and try again.",
            });
        }

        // ========================================
        // RECORD ADMIN ACTIVITY
        // ========================================

        // Revocation should remain successful even if
        // activity logging temporarily fails.
        try {
            await Activity.create({
                user: req.user._id,
                action: "other",
                description:
                    `Admin revoked a login session for user ${revokedSession.user}.`,
                entityType: "User",
                entityId: revokedSession.user,
                ipAddress: req.ip || "",
                metadata: {
                    sessionId: revokedSession._id,
                    actionType: "session-revoked",
                },
            });

        } catch (activityError) {
            console.error(
                "Session revocation activity logging failed:",
                activityError.message
            );
        }

        // ========================================
        // RESPONSE
        // ========================================

        const responseSession = await Session.findById(
            revokedSession._id
        ).populate("user", "name email role");

        return res.status(200).json({
            success: true,
            message: "Session revoked successfully.",
            session: responseSession,
        });

    } catch (error) {
        next(error);
    }
};
