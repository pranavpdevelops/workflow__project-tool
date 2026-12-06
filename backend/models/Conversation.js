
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
                    if (!Array.isArray(participants) || participants.length !== 2) {
                        return false;
                    }

                    const ids = participants.map((id) => id.toString());

                    return (
                        mongoose.isValidObjectId(ids[0]) &&
                        mongoose.isValidObjectId(ids[1]) &&
                        ids[0] !== ids[1]
                    );
                },
                message:
                    "A conversation must have exactly two different valid participants",
            },
        },

        // Sorted participant IDs joined into one unique key.
        // Example: adminId_employeeId
        participantKey: {
            type: String,
            trim: true,
            default: undefined,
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
            default: null,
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

// Unique participant key for new conversations.
conversationSchema.index(
    { participantKey: 1 },
    {
        unique: true,
        partialFilterExpression: {
            participantKey: { $type: "string" },
        },
    }
);

// Retrieve conversations for a particular user.
conversationSchema.index({
    participants: 1,
    isActive: 1,
    lastMessageAt: -1,
});

const Conversation = mongoose.model(
    "Conversation",
    conversationSchema
);

export default Conversation;
