
import mongoose from "mongoose";
import Conversation from "../models/Conversation.js";

// ========================================
// VERIFY CONVERSATION PARTICIPANT
// ========================================

const verifyConversationParticipant = async (
    req,
    res,
    next
) => {
    try {
        const { conversationId } = req.params;

        // ========================================
        // VALIDATE AUTHENTICATED USER
        // ========================================

        if (!req.user?._id) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        // ========================================
        // VALIDATE CONVERSATION ID
        // ========================================

        if (
            typeof conversationId !== "string" ||
            !mongoose.Types.ObjectId.isValid(conversationId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation ID",
            });
        }

        // ========================================
        // CHECK CONVERSATION OWNERSHIP
        // ========================================

        const conversation = await Conversation.findOne({
            _id: conversationId,
            participants: req.user._id,
            isActive: true,
        }).select(
            "_id participants conversationType isActive"
        );

        // ========================================
        // DENY UNAUTHORIZED ACCESS
        // ========================================

        if (!conversation) {
            return res.status(403).json({
                success: false,
                message:
                    "You do not have access to this conversation",
            });
        }

        // ========================================
        // ATTACH AUTHORIZED CONVERSATION
        // ========================================

        req.conversation = conversation;

        next();

    } catch (error) {
        console.error(
            "Conversation access verification failed:",
            error.message
        );

        next(error);
    }
};

export default verifyConversationParticipant;
