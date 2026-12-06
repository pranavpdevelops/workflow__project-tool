
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

import User from "../models/User.js";
import Session from "../models/Session.js";
import Conversation from "../models/Conversation.js";

// ========================================
// ONLINE USERS
// ========================================

// Tracks multiple tabs and devices.
// This Map is local to one backend instance.
const onlineUsers = new Map();

// Update session activity at most once every 5 minutes.
const ACTIVITY_UPDATE_INTERVAL = 5 * 60 * 1000;

// Check session validity every 60 seconds.
const SESSION_CHECK_INTERVAL = 60 * 1000;

// ========================================
// HELPER FUNCTIONS
// ========================================

const getUserRoom = (userId) => `user:${userId}`;

const getConversationRoom = (conversationId) =>
    `conversation:${conversationId}`;

const sendCallback = (callback, response) => {
    if (typeof callback === "function") {
        callback(response);
    }
};

// ========================================
// NOTIFY CONTACTS ABOUT ONLINE STATUS
// ========================================

const notifyContacts = async (io, userId, isOnline) => {
    try {
        const conversations = await Conversation.find({
            participants: userId,
            isActive: true,
        }).select("participants");

        const contactIds = new Set();

        conversations.forEach((conversation) => {
            conversation.participants.forEach((participant) => {
                const participantId = participant.toString();

                if (participantId !== userId.toString()) {
                    contactIds.add(participantId);
                }
            });
        });

        contactIds.forEach((contactId) => {
            io.to(getUserRoom(contactId)).emit("user_status", {
                userId: userId.toString(),
                isOnline,
            });
        });
    } catch (error) {
        console.error(
            "Online status notification failed:",
            error.message
        );
    }
};

// ========================================
// CHECK ACTIVE SESSION
// ========================================

const isSessionActive = async (socket) => {
    try {
        const session = await Session.findOne({
            _id: socket.session._id,
            user: socket.user._id,
            status: "active",
            expiresAt: {
                $gt: new Date(),
            },
        }).select("_id");

        if (!session) {
            return false;
        }

        const user = await User.findOne({
            _id: socket.user._id,
            isActive: true,
        }).select("_id");

        return Boolean(user);
    } catch (error) {
        console.error(
            "Socket session validation failed:",
            error.message
        );

        return false;
    }
};

// ========================================
// CONFIGURE SOCKET.IO
// ========================================

export const configureChatSocket = (io) => {

    // ========================================
    // SOCKET AUTHENTICATION MIDDLEWARE
    // ========================================

    io.use(async (socket, next) => {
        try {
            const token = socket.handshake.auth?.token;

            if (
                typeof token !== "string" ||
                !token.trim()
            ) {
                return next(
                    new Error("Authentication token is required")
                );
            }

            if (!process.env.JWT_SECRET) {
                console.error("JWT_SECRET is not configured");

                return next(
                    new Error("Socket authentication unavailable")
                );
            }

            // Verify JWT using the expected algorithm.
            const decoded = jwt.verify(
                token,
                process.env.JWT_SECRET,
                {
                    algorithms: ["HS256"],
                }
            );

            // Validate token claims.
            if (
                !decoded ||
                typeof decoded.id !== "string" ||
                typeof decoded.sid !== "string" ||
                !mongoose.Types.ObjectId.isValid(decoded.id) ||
                !mongoose.Types.ObjectId.isValid(decoded.sid)
            ) {
                return next(
                    new Error("Invalid authentication token")
                );
            }

            // Verify active session.
            const session = await Session.findOne({
                _id: decoded.sid,
                user: decoded.id,
                status: "active",
                expiresAt: {
                    $gt: new Date(),
                },
            });

            if (!session) {
                return next(
                    new Error("Session expired or invalid")
                );
            }

            // Verify active user.
            const user = await User.findOne({
                _id: decoded.id,
                isActive: true,
            }).select("_id name email role");

            if (!user) {
                return next(
                    new Error("User not found or inactive")
                );
            }

            // Attach authenticated information.
            socket.user = user;
            socket.session = session;
            socket.lastActivityUpdate = 0;

            next();
        } catch (error) {
            console.error(
                "Socket authentication failed:",
                error.message
            );

            next(
                new Error("Socket authentication failed")
            );
        }
    });

    // ========================================
    // SOCKET CONNECTION
    // ========================================

    io.on("connection", async (socket) => {
        const userId = socket.user._id.toString();

        const userRoom = getUserRoom(userId);

        // Join private user room.
        socket.join(userRoom);

        // Track multiple tabs and devices.
        const currentCount = onlineUsers.get(userId) || 0;

        onlineUsers.set(userId, currentCount + 1);

        // Notify contacts when user first becomes online.
        if (currentCount === 0) {
            await notifyContacts(io, userId, true);
        }

        console.log(
            `Chat socket connected: ${socket.user.name}`
        );

        // ========================================
        // PERIODIC SESSION VALIDATION
        // ========================================

        const sessionCheckInterval = setInterval(async () => {
            // Do not perform work for disconnected sockets.
            if (!socket.connected) {
                return;
            }

            const active = await isSessionActive(socket);

            if (!active) {
                console.log(
                    `Disconnecting invalid socket session: ${socket.user.name}`
                );

                socket.disconnect(true);
            }
        }, SESSION_CHECK_INTERVAL);

        // ========================================
        // JOIN CONVERSATION
        // ========================================

        socket.on(
            "join_conversation",
            async (conversationId, callback) => {
                try {
                    if (
                        typeof conversationId !== "string" ||
                        !mongoose.isValidObjectId(conversationId)
                    ) {
                        return sendCallback(callback, {
                            success: false,
                            message: "Valid conversation ID is required",
                        });
                    }

                    // Verify membership and active conversation.
                    const conversation = await Conversation.findOne({
                        _id: conversationId,
                        participants: socket.user._id,
                        isActive: true,
                    }).select("_id");

                    if (!conversation) {
                        return sendCallback(callback, {
                            success: false,
                            message: "Conversation access denied",
                        });
                    }

                    // Join only after database authorization.
                    socket.join(
                        getConversationRoom(conversationId)
                    );

                    sendCallback(callback, {
                        success: true,
                        message: "Joined conversation",
                    });
                } catch (error) {
                    console.error(
                        "Join conversation error:",
                        error.message
                    );

                    sendCallback(callback, {
                        success: false,
                        message: "Unable to join conversation",
                    });
                }
            }
        );

        // ========================================
        // LEAVE CONVERSATION
        // ========================================

        socket.on(
            "leave_conversation",
            (conversationId, callback) => {
                if (
                    typeof conversationId !== "string" ||
                    !mongoose.isValidObjectId(conversationId)
                ) {
                    return sendCallback(callback, {
                        success: false,
                        message: "Invalid conversation ID",
                    });
                }

                socket.leave(
                    getConversationRoom(conversationId)
                );

                sendCallback(callback, {
                    success: true,
                    message: "Left conversation",
                });
            }
        );

        // ========================================
        // UPDATE SESSION ACTIVITY
        // ========================================

        socket.on("chat_activity", async () => {
            try {
                const now = Date.now();

                // Avoid excessive database writes.
                if (
                    now - socket.lastActivityUpdate <
                    ACTIVITY_UPDATE_INTERVAL
                ) {
                    return;
                }

                // Verify session and user are still active.
                const active = await isSessionActive(socket);

                if (!active) {
                    socket.disconnect(true);
                    return;
                }

                // Update activity only for a valid session.
                const result = await Session.updateOne(
                    {
                        _id: socket.session._id,
                        user: socket.user._id,
                        status: "active",
                        expiresAt: {
                            $gt: new Date(),
                        },
                    },
                    {
                        $set: {
                            lastActivityAt: new Date(),
                        },
                    }
                );

                if (result.matchedCount === 0) {
                    socket.disconnect(true);
                    return;
                }

                socket.lastActivityUpdate = now;
            } catch (error) {
                console.error(
                    "Session activity update failed:",
                    error.message
                );
            }
        });

        // ========================================
        // DISCONNECT
        // ========================================

        socket.on("disconnect", async (reason) => {
            // Stop periodic session validation.
            clearInterval(sessionCheckInterval);

            console.log(
                `Chat socket disconnected: ${socket.user.name}`,
                reason
            );

            const remainingCount = Math.max(
                (onlineUsers.get(userId) || 1) - 1,
                0
            );

            if (remainingCount === 0) {
                onlineUsers.delete(userId);

                await notifyContacts(
                    io,
                    userId,
                    false
                );
            } else {
                onlineUsers.set(
                    userId,
                    remainingCount
                );
            }
        });
    });
};
