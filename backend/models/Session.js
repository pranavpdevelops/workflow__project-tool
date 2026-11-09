
import mongoose from "mongoose";

const sessionSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },

        status: {
            type: String,
            enum: ["active", "logged-out", "revoked", "expired"],
            default: "active",
            required: true,
        },

        ipAddress: {
            type: String,
            trim: true,
            default: "",
        },

        userAgent: {
            type: String,
            trim: true,
            default: "",
        },

        deviceInfo: {
            type: String,
            trim: true,
            default: "",
        },

        lastActivityAt: {
            type: Date,
            default: Date.now,
        },

        expiresAt: {
            type: Date,
            required: true,
        },

        loggedOutAt: {
            type: Date,
            default: null,
        },

        revokedAt: {
            type: Date,
            default: null,
        },

        revokedReason: {
            type: String,
            trim: true,
            default: "",
        },
    },
    {
        timestamps: true,
    }
);

// Find active sessions belonging to a user
sessionSchema.index({
    user: 1,
    status: 1,
});

// Find sessions by expiry date
sessionSchema.index({
    expiresAt: 1,
});

const Session = mongoose.model("Session", sessionSchema);

export default Session;
