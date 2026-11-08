
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const userSchema = new mongoose.Schema(
    {
        // Employee or admin name
        name: {
            type: String,
            required: [true, "Name is required"],
            trim: true,
        },

        // Login email
        email: {
            type: String,
            required: [true, "Email is required"],
            unique: true,
            lowercase: true,
            trim: true,
        },

        // User password
        password: {
            type: String,
            required: [true, "Password is required"],
            minlength: [8, "Password must be at least 8 characters"],
            select: false,
        },

        // User role
        role: {
            type: String,
            enum: ["admin", "employee"],
            default: "employee",
            required: true,
        },

        // Employee department
        department: {
            type: String,
            trim: true,
            default: "",
        },

        // Employee designation
        designation: {
            type: String,
            trim: true,
            default: "",
        },

        // Account activation status
        isActive: {
            type: Boolean,
            default: true,
        },

        // Admin who created this employee
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

// Hash password before saving
userSchema.pre("save", async function () {
    if (!this.isModified("password")) {
        return;
    }

    const salt = await bcrypt.genSalt(10);

    this.password = await bcrypt.hash(this.password, salt);
});

// Compare login password with hashed password
userSchema.methods.comparePassword = async function (enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

// Create User model
const User = mongoose.model("User", userSchema);

export default User;
