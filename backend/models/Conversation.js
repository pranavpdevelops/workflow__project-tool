
import mongoose from "mongoose";

const conversationSchema = new mongoose.Schema(
    {
        participants: {
            type: [
                {
                    type: mongoose.Schema.Types.ObjectId,
                    ref: "User",
                },
            ],
            required: true,
            validate: {
                validator: function (participants) {
                    return participants.length === 2;
                },
                message: "A conversation must have exactly two participants",
            },
        },

        conversationType: {
            type: String,
            enum: ["admin-employee"],
            default: "admin-employee",
        },

        lastMessage: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Message",
            default: null,
        },

        lastMessageAt: {
            type: Date,
            default: Date.now,
        },

        isActive: {
            type: Boolean,
            default: true,
        },
    },
    {
        timestamps: true,
    }
);

// Prevent duplicate conversations for the same two users
conversationSchema.index(
    { participants: 1 },
    { unique: true }
);

// Efficiently retrieve conversations by participant
conversationSchema.index({
    participants: 1,
    lastMessageAt: -1,
});

const Conversation = mongoose.model(
    "Conversation",
    conversationSchema
);

export default Conversation;
