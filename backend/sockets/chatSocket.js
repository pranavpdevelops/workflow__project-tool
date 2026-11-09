
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Session from "../models/Session.js";
import Conversation from "../models/Conversation.js";

const onlineUsers = new Map();

const getUserRoom = (userId) => `user:${userId}`;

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

export const configureChatSocket = (io) => {
    // Socket authentication
    io.use(async (socket, next) => {
        try {
            const token = socket.handshake.auth?.token;

            if (!token) {
                return next(
                    new Error("Authentication token is required")
                );
            }

            const decoded = jwt.verify(
                token,
                process.env.JWT_SECRET
            );

            if (!decoded.id || !decoded.sid) {
                return next(new Error("Invalid authentication token"));
            }

            const session = await Session.findOne({
                _id: decoded.sid,
                user: decoded.id,
                status: "active",
                expiresAt: { $gt: new Date() },
            });

            if (!session) {
                return next(
                    new Error("Session expired or invalid")
                );
            }

            const user = await User.findOne({
                _id: decoded.id,
                isActive: true,
            }).select("_id name email role");

            if (!user) {
                return next(
                    new Error("User not found or inactive")
                );
            }

            socket.user = user;
            socket.session = session;

            next();
        } catch (error) {
            next(new Error("Socket authentication failed"));
        }
    });

    // Connected user
    io.on("connection", async (socket) => {
        const userId = socket.user._id.toString();
        const userRoom = getUserRoom(userId);

        // Join private user room
        socket.join(userRoom);

        // Track multiple tabs and devices
        const currentCount = onlineUsers.get(userId) || 0;

        onlineUsers.set(userId, currentCount + 1);

        // Notify contacts when user first becomes online
        if (currentCount === 0) {
            await notifyContacts(io, userId, true);
        }

        console.log(`User connected: ${socket.user.name}`);

        // Join conversation
        socket.on(
            "join_conversation",
            async (conversationId, callback) => {
                try {
                    if (!conversationId) {
                        return callback?.({
                            success: false,
                            message: "Conversation ID is required",
                        });
                    }

                    const conversation = await Conversation.findOne({
                        _id: conversationId,
                        participants: socket.user._id,
                        isActive: true,
                    });

                    if (!conversation) {
                        return callback?.({
                            success: false,
                            message: "Conversation access denied",
                        });
                    }

                    socket.join(`conversation:${conversationId}`);

                    callback?.({
                        success: true,
                        message: "Joined conversation",
                    });
                } catch (error) {
                    callback?.({
                        success: false,
                        message: "Unable to join conversation",
                    });
                }
            }
        );

        // Leave conversation
        socket.on("leave_conversation", (conversationId) => {
            if (conversationId) {
                socket.leave(`conversation:${conversationId}`);
            }
        });

        // Update session activity
        socket.on("chat_activity", async () => {
            try {
                await Session.updateOne(
                    {
                        _id: socket.session._id,
                        status: "active",
                    },
                    {
                        $set: {
                            lastActivityAt: new Date(),
                        },
                    }
                );
            } catch (error) {
                console.error(
                    "Session activity update failed:",
                    error.message
                );
            }
        });

        // Disconnect user
        socket.on("disconnect", async () => {
            const remainingCount = Math.max(
                (onlineUsers.get(userId) || 1) - 1,
                0
            );

            if (remainingCount === 0) {
                onlineUsers.delete(userId);

                await notifyContacts(io, userId, false);
            } else {
                onlineUsers.set(userId, remainingCount);
            }

            console.log(`User disconnected: ${socket.user.name}`);
        });
    });
};
