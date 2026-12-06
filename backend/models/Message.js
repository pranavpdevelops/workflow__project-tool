
import mongoose from "mongoose";

const attachmentSchema = new mongoose.Schema(
    {
        url: {
            type: String,
            required: true,
            trim: true,
            maxlength: 1000,
        },

        originalName: {
            type: String,
            required: true,
            trim: true,
            maxlength: 255,
        },

        mimeType: {
            type: String,
            required: true,
            trim: true,
            maxlength: 150,
        },

        size: {
            type: Number,
            required: true,
            min: 1,
            max: 10 * 1024 * 1024,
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
            validate: {
                validator: (attachments) => attachments.length <= 5,
                message: "A message cannot contain more than 5 attachments",
            },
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

// Validate message content and attachment type
messageSchema.pre("validate", function () {
    if (this.isDeleted) {
        return;
    }

    const hasContent = Boolean(this.content?.trim());
    const hasAttachments = this.attachments?.length > 0;

    if (!hasContent && !hasAttachments) {
        this.invalidate(
            "content",
            "A message must contain text or an attachment"
        );
    }

    if (this.type === "text" && !hasContent) {
        this.invalidate(
            "content",
            "Text messages must contain text"
        );
    }

    if (
        (this.type === "image" || this.type === "file") &&
        !hasAttachments
    ) {
        this.invalidate(
            "attachments",
            "Image and file messages must contain an attachment"
        );
    }

    if (
        this.type === "image" &&
        this.attachments?.some(
            (attachment) => !attachment.mimeType?.startsWith("image/")
        )
    ) {
        this.invalidate(
            "attachments",
            "Image messages can only contain image attachments"
        );
    }
});

// Indexes for message retrieval
messageSchema.index({
    conversation: 1,
    createdAt: -1,
});

messageSchema.index({
    receiver: 1,
    isRead: 1,
    createdAt: -1,
});

messageSchema.index({
    sender: 1,
    createdAt: -1,
});

const Message = mongoose.model("Message", messageSchema);

export default Message;
