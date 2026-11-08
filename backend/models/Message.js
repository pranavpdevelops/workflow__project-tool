
import mongoose from "mongoose";

const attachmentSchema = new mongoose.Schema(
    {
        fileName: {
            type: String,
            required: true,
            trim: true,
        },

        fileUrl: {
            type: String,
            required: true,
            trim: true,
        },

        fileType: {
            type: String,
            required: true,
            trim: true,
        },

        fileSize: {
            type: Number,
            required: true,
            min: 0,
        },
    },
    {
        _id: false,
    }
);

const messageSchema = new mongoose.Schema(
    {
        conversation: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Conversation",
            required: true,
            index: true,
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

        messageType: {
            type: String,
            enum: ["text", "image", "file"],
            default: "text",
        },

        content: {
            type: String,
            trim: true,
            maxlength: [5000, "Message cannot exceed 5000 characters"],
            default: "",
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

        isDeleted: {
            type: Boolean,
            default: false,
        },

        deletedAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

// Validate that a message has text or an attachment
messageSchema.pre("validate", function () {
    const hasContent = Boolean(this.content?.trim());
    const hasAttachments = this.attachments?.length > 0;

    if (!hasContent && !hasAttachments) {
        this.invalidate(
            "content",
            "A message must contain text or an attachment"
        );
    }
});

// Automatically maintain read timestamp
messageSchema.pre("save", function () {
    if (this.isModified("isRead")) {
        if (this.isRead) {
            this.readAt = this.readAt || new Date();
        } else {
            this.readAt = null;
        }
    }
});

// Automatically maintain edit timestamp
messageSchema.pre("save", function () {
    if (this.isModified("content") && !this.isNew) {
        this.isEdited = true;
        this.editedAt = new Date();
    }
});

// Soft delete message
messageSchema.pre("save", function () {
    if (this.isModified("isDeleted")) {
        if (this.isDeleted) {
            this.deletedAt = new Date();
            this.content = "This message was deleted";
            this.attachments = [];
        } else {
            this.deletedAt = null;
        }
    }
});

// Retrieve conversation messages in chronological order
messageSchema.index({
    conversation: 1,
    createdAt: 1,
});

// Retrieve unread messages for a receiver
messageSchema.index({
    receiver: 1,
    isRead: 1,
});

const Message = mongoose.model("Message", messageSchema);

export default Message;
