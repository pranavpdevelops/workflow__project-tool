
import express from "express";
import rateLimit from "express-rate-limit";

import {
    login,
    getMe,
    logout,
    setupPassword,
    updateProfile,
    changePassword,
} from "../controllers/authcontrollers.js";

import protect from "../middleware/authmiddleware.js";

const router = express.Router();

// ========================================
// LOGIN RATE LIMIT
// ========================================

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true,

    message: {
        success: false,
        message:
            "Too many login attempts. Please try again after 15 minutes.",
    },
});

// ========================================
// PASSWORD SETUP RATE LIMIT
// ========================================

const passwordSetupLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,

    message: {
        success: false,
        message:
            "Too many password setup attempts. Please try again later.",
    },
});

// ========================================
// CHANGE PASSWORD RATE LIMIT
// ========================================

const changePasswordLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true,

    message: {
        success: false,
        message:
            "Too many password change attempts. Please try again later.",
    },
});

// ========================================
// PUBLIC ROUTES
// ========================================

router.post("/login", loginLimiter, login);

router.post(
    "/setup-password",
    passwordSetupLimiter,
    setupPassword
);

// ========================================
// PROTECTED ROUTES
// ========================================

router.get("/me", protect, getMe);

router.put("/profile", protect, updateProfile);

router.put(
    "/change-password",
    protect,
    changePasswordLimiter,
    changePassword
);

router.post("/logout", protect, logout);

export default router;
