
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const userSchema = new mongoose.Schema(
    {
        // ========================================
        // BASIC USER INFORMATION
        // ========================================

        name: {
            type: String,
            required: [true, "Name is required"],
            trim: true,
        },

        email: {
            type: String,
            required: [true, "Email is required"],
            unique: true,
            lowercase: true,
            trim: true,
        },

        password: {
            type: String,
            required: [true, "Password is required"],
            minlength: [8, "Password must be at least 8 characters"],
            select: false,
        },

        // ========================================
        // USER ROLE
        // ========================================

        role: {
            type: String,
            enum: ["admin", "employee"],
            default: "employee",
            required: true,
        },

        department: {
            type: String,
            trim: true,
            default: "",
        },

        designation: {
            type: String,
            trim: true,
            default: "",
        },

        // ========================================
        // ACCOUNT STATUS
        // ========================================

        isActive: {
            type: Boolean,
            default: true,
        },

        // Email verification status
        // Only verified users can log in.
        isEmailVerified: {
            type: Boolean,
            default: false,
        },

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },

        // ========================================
        // EMPLOYEE PASSWORD SETUP
        // ========================================

        isPasswordSetupComplete: {
            type: Boolean,
            default: true,
        },

        // Hashed password setup token
        passwordSetupTokenHash: {
            type: String,
            default: null,
            select: false,
        },

        // Password setup link expiration
        passwordSetupExpiresAt: {
            type: Date,
            default: null,
            select: false,
        },
    },
    {
        timestamps: true,
    }
);

// ========================================
// HASH PASSWORD WHEN CHANGED
// ========================================

userSchema.pre("save", async function () {
    if (!this.isModified("password")) return;

    const salt = await bcrypt.genSalt(10);

    this.password = await bcrypt.hash(this.password, salt);
});

// ========================================
// COMPARE PASSWORD
// ========================================

userSchema.methods.comparePassword = async function (enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

const User = mongoose.model("User", userSchema);

export default User;
