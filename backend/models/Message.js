
import mongoose from "mongoose";

const attachmentSchema = new mongoose.Schema(
    {
        url: {
            type: String,
            required: true,
        },
        originalName: {
            type: String,
            required: true,
        },
        mimeType: {
            type: String,
            required: true,
        },
        size: {
            type: Number,
            required: true,
        },
    },
    { _id: false }
);

const messageSchema = new mongoose.Schema(
    {
        conversation: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Conversation",
            required: true,
        },

        sender: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        receiver: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        type: {
            type: String,
            enum: ["text", "image", "file"],
            default: "text",
        },

        content: {
            type: String,
            trim: true,
            default: "",
            maxlength: 5000,
        },

        attachments: {
            type: [attachmentSchema],
            default: [],
        },

        isRead: {
            type: Boolean,
            default: false,
        },

        readAt: {
            type: Date,
            default: null,
        },

        isEdited: {
            type: Boolean,
            default: false,
        },

        editedAt: {
            type: Date,
            default: null,
        },

        // Message deleted for everyone
        isDeleted: {
            type: Boolean,
            default: false,
        },

        deletedAt: {
            type: Date,
            default: null,
        },

        deletedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },

        deletionType: {
            type: String,
            enum: ["message", "clear-chat", null],
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

// Validate that every new, non-deleted message
// contains text or an attachment
messageSchema.pre("validate", async function () {
    if (this.isDeleted) {
        return;
    }

    const hasContent = Boolean(this.content?.trim());
    const hasAttachments = this.attachments?.length > 0;

    if (!hasContent && !hasAttachments) {
        throw new Error(
            "A message must contain text or an attachment"
        );
    }
});

// Index for retrieving conversation messages
messageSchema.index({
    conversation: 1,
    createdAt: -1,
});

const Message = mongoose.model("Message", messageSchema);

export default Message;
