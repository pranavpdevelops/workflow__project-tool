
import mongoose from "mongoose";
import Conversation from "../models/Conversation.js";

const verifyConversationParticipant = async (req, res, next) => {
    try {
        const { conversationId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(conversationId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation ID",
            });
        }

        const conversation = await Conversation.findOne({
            _id: conversationId,
            participants: req.user._id,
            isActive: true,
        });

        if (!conversation) {
            return res.status(403).json({
                success: false,
                message: "You do not have access to this conversation",
            });
        }

        req.conversation = conversation;
        next();
    } catch (error) {
        next(error);
    }
};

export default verifyConversationParticipant;
