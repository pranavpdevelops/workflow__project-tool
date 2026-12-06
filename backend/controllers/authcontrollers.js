
import jwt from "jsonwebtoken";
import crypto from "crypto";
import bcrypt from "bcryptjs";

import User from "../models/User.js";
import Session from "../models/Session.js";
import { notifyAdmins } from "../services/notificationService.js";

// ========================================
// EMAIL VALIDATION
// ========================================

const isValidEmail = (email) => {
    if (
        typeof email !== "string" ||
        email.length > 254 ||
        email.length === 0
    ) {
        return false;
    }

    const normalizedEmail = email.trim().toLowerCase();

    const emailRegex =
        /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

    return emailRegex.test(normalizedEmail);
};

// ========================================
// COMMON PASSWORD BLOCKLIST
// ========================================

const commonPasswords = new Set(
    [
        "password",
        "password123",
        "password1234",
        "admin",
        "admin123",
        "admin1234",
        "welcome",
        "welcome123",
        "qwerty",
        "qwerty123",
        "letmein",
        "letmein123",
        "123456",
        "12345678",
        "123456789",
        "1234567890",
        "abc123",
        "iloveyou",
        "changeme",
        "monkey123",
        "football123",
        "dragon123",
        "passw0rd",
        "p@ssword",
    ].map((password) =>
        password.toLowerCase().replace(/[^a-z0-9]/g, "")
    )
);

// ========================================
// BREACHED PASSWORD CHECK
// Have I Been Pwned - k-Anonymity
// ========================================

const checkPwnedPassword = async (password) => {
    try {
        // Generate SHA-1 hash locally.
        // The actual password is never sent.
        const passwordHash = crypto
            .createHash("sha1")
            .update(password, "utf8")
            .digest("hex")
            .toUpperCase();

        // Send only the first five hash characters.
        const prefix = passwordHash.slice(0, 5);
        const suffix = passwordHash.slice(5);

        const response = await fetch(
            `https://api.pwnedpasswords.com/range/${prefix}`,
            {
                method: "GET",
                headers: {
                    "User-Agent": "WorkFlow-Password-Check/1.0",
                    "Add-Padding": "true",
                },
                signal: AbortSignal.timeout(5000),
            }
        );

        if (!response.ok) {
            throw new Error(
                "Password security service unavailable."
            );
        }

        const results = await response.text();

        const isCompromised = results
            .split(/\r?\n/)
            .some((line) => {
                const [hashSuffix, countText] = line.split(":");

                return (
                    hashSuffix?.trim().toUpperCase() === suffix &&
                    Number(countText) > 0
                );
            });

        return {
            available: true,
            compromised: isCompromised,
        };

    } catch (error) {
        console.error(
            "Breached password check failed:",
            error.message
        );

        return {
            available: false,
            compromised: false,
        };
    }
};

// ========================================
// STRONG PASSWORD VALIDATION
// ========================================

const validateStrongPassword = async (password) => {
    if (typeof password !== "string") {
        return {
            valid: false,
            message: "Password is required.",
        };
    }

    if (password.length < 8) {
        return {
            valid: false,
            message:
                "Password must contain at least 8 characters.",
        };
    }

    if (Buffer.byteLength(password, "utf8") > 72) {
        return {
            valid: false,
            message:
                "Password must not exceed 72 UTF-8 bytes.",
        };
    }

    if (!/[A-Z]/.test(password)) {
        return {
            valid: false,
            message:
                "Password must contain at least one uppercase letter.",
        };
    }

    if (!/[a-z]/.test(password)) {
        return {
            valid: false,
            message:
                "Password must contain at least one lowercase letter.",
        };
    }

    if (!/[0-9]/.test(password)) {
        return {
            valid: false,
            message:
                "Password must contain at least one number.",
        };
    }

    if (!/[^A-Za-z0-9]/.test(password)) {
        return {
            valid: false,
            message:
                "Password must contain at least one special character.",
        };
    }

    // Check common passwords.
    const normalizedPassword = password
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");

    if (commonPasswords.has(normalizedPassword)) {
        return {
            valid: false,
            message:
                "This password is too common. Please choose a different password.",
        };
    }

    // Check known breached passwords.
    const breachCheck = await checkPwnedPassword(password);

    if (!breachCheck.available) {
        return {
            valid: false,
            statusCode: 503,
            message:
                "Password security checking is temporarily unavailable. Please try again.",
        };
    }

    if (breachCheck.compromised) {
        return {
            valid: false,
            message:
                "This password has appeared in known data breaches. Please choose a different password.",
        };
    }

    return {
        valid: true,
        message: "Password is strong.",
    };
};

// ========================================
// SESSION EXPIRATION
// ========================================

const getExpirationDate = (expiresIn) => {
    if (typeof expiresIn === "number") {
        if (!Number.isFinite(expiresIn) || expiresIn <= 0) {
            throw new Error("Invalid JWT expiration value");
        }

        return new Date(Date.now() + expiresIn * 1000);
    }

    const match = String(expiresIn).match(/^(\d+)(s|m|h|d)$/);

    if (!match || Number(match[1]) <= 0) {
        throw new Error("Invalid JWT_EXPIRES_IN format");
    }

    const value = Number(match[1]);

    const units = {
        s: 1000,
        m: 60 * 1000,
        h: 60 * 60 * 1000,
        d: 24 * 60 * 60 * 1000,
    };

    return new Date(Date.now() + value * units[match[2]]);
};

// ========================================
// GENERATE JWT
// ========================================

const generateToken = (userId, sessionId, expiresIn) => {
    const secret = process.env.JWT_SECRET;

    if (!secret || secret.length < 32) {
        throw new Error(
            "JWT_SECRET must contain at least 32 characters"
        );
    }

    return jwt.sign(
        {
            id: userId,
            sid: sessionId,
        },
        secret,
        {
            expiresIn,
            algorithm: "HS256",
        }
    );
};

// ========================================
// SAFE USER RESPONSE
// ========================================

const getSafeUserData = (user) => ({
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    department: user.department,
    designation: user.designation,
    isActive: user.isActive,
    isEmailVerified: user.isEmailVerified,
    createdAt: user.createdAt,
});

// ========================================
// LOGIN
// ========================================

export const login = async (req, res, next) => {
    try {
        const { email, password } = req.body || {};

        if (
            typeof email !== "string" ||
            typeof password !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid email and password are required.",
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        if (!isValidEmail(normalizedEmail)) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid email address.",
            });
        }

        if (
            !password ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid email or password.",
            });
        }

        const user = await User.findOne({
            email: normalizedEmail,
        }).select("+password");

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password",
            });
        }

        if (!user.isActive) {
            return res.status(403).json({
                success: false,
                message: "Your account has been deactivated",
            });
        }

        if (user.isEmailVerified !== true) {
            return res.status(403).json({
                success: false,
                message: "Your email is not verified.",
                code: "EMAIL_NOT_VERIFIED",
            });
        }

        if (
            user.role === "employee" &&
            user.isPasswordSetupComplete === false
        ) {
            return res.status(403).json({
                success: false,
                message:
                    "Please complete your password setup using the email link before logging in.",
            });
        }

        // Verify password against this account only.
        const passwordMatches = await user.comparePassword(password);

        if (!passwordMatches) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password",
            });
        }

        const expiresIn = process.env.JWT_EXPIRES_IN || "1d";
        const expiresAt = getExpirationDate(expiresIn);

        const session = new Session({
            user: user._id,
            status: "active",
            ipAddress: req.ip || "",
            userAgent: req.get("user-agent") || "",
            deviceInfo: req.get("sec-ch-ua-platform") || "",
            lastActivityAt: new Date(),
            expiresAt,
        });

        const token = generateToken(
            user._id,
            session._id,
            expiresIn
        );

        await session.save();

        if (user.role === "employee") {
            try {
                await notifyAdmins({
                    sender: user._id,
                    type: "employee-login",
                    title: "Employee Login",
                    message: `${user.name} has logged in successfully.`,
                    link: "/admin/activity-logs",
                });
            } catch (notificationError) {
                console.error(
                    "Employee login notification failed:",
                    notificationError.message
                );
            }
        }

        return res.status(200).json({
            success: true,
            message: "Login successful",
            token,
            user: getSafeUserData(user),
            sessionId: session._id,
        });

    } catch (error) {
        next(error);
    }
};

// ========================================
// EMPLOYEE PASSWORD SETUP
// ========================================

export const setupPassword = async (req, res, next) => {
    try {
        const { token, password } = req.body || {};

        if (
            typeof token !== "string" ||
            typeof password !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Setup token and password are required",
            });
        }

        if (!/^[a-f0-9]{64}$/i.test(token)) {
            return res.status(400).json({
                success: false,
                message: "Invalid or expired password setup link",
            });
        }

        // Validate password.
        const passwordValidation =
            await validateStrongPassword(password);

        if (!passwordValidation.valid) {
            return res
                .status(passwordValidation.statusCode || 400)
                .json({
                    success: false,
                    message: passwordValidation.message,
                });
        }

        const tokenHash = crypto
            .createHash("sha256")
            .update(token)
            .digest("hex");

        const employee = await User.findOne({
            passwordSetupTokenHash: tokenHash,
            passwordSetupExpiresAt: { $gt: new Date() },
            role: "employee",
            isPasswordSetupComplete: false,
            isActive: true,
        }).select(
            "+passwordSetupTokenHash +passwordSetupExpiresAt"
        );

        if (!employee) {
            return res.status(400).json({
                success: false,
                message:
                    "This password setup link is invalid, expired, or already used. Please contact your Admin for a new link.",
            });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const updatedEmployee = await User.findOneAndUpdate(
            {
                _id: employee._id,
                passwordSetupTokenHash: tokenHash,
                passwordSetupExpiresAt: { $gt: new Date() },
                isPasswordSetupComplete: false,
                isActive: true,
                role: "employee",
            },
            {
                $set: {
                    password: hashedPassword,
                    isPasswordSetupComplete: true,
                    isEmailVerified: true,
                },
                $unset: {
                    passwordSetupTokenHash: "",
                    passwordSetupExpiresAt: "",
                },
            },
            {
                new: true,
                runValidators: true,
            }
        );

        if (!updatedEmployee) {
            return res.status(400).json({
                success: false,
                message:
                    "This password setup link has expired or has already been used.",
            });
        }

        return res.status(200).json({
            success: true,
            message:
                "Strong password created successfully. Your email has been verified. You can now log in to WorkFlow.",
        });

    } catch (error) {
        next(error);
    }
};

// ========================================
// GET CURRENT USER
// ========================================

export const getMe = async (req, res, next) => {
    try {
        return res.status(200).json({
            success: true,
            user: req.user,
        });
    } catch (error) {
        next(error);
    }
};

// ========================================
// UPDATE CURRENT USER PROFILE
// ========================================

export const updateProfile = async (req, res, next) => {
    try {
        const { name } = req.body || {};

        if (typeof name !== "string") {
            return res.status(400).json({
                success: false,
                message: "Name is required.",
            });
        }

        const trimmedName = name.trim();

        if (!trimmedName) {
            return res.status(400).json({
                success: false,
                message: "Name cannot be empty.",
            });
        }

        if (trimmedName.length > 100) {
            return res.status(400).json({
                success: false,
                message: "Name cannot exceed 100 characters.",
            });
        }

        const updatedUser = await User.findByIdAndUpdate(
            req.user._id,
            {
                $set: {
                    name: trimmedName,
                },
            },
            {
                new: true,
                runValidators: true,
            }
        );

        if (!updatedUser) {
            return res.status(404).json({
                success: false,
                message: "User account not found.",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Profile updated successfully.",
            user: getSafeUserData(updatedUser),
        });

    } catch (error) {
        next(error);
    }
};

// ========================================
// CHANGE CURRENT USER PASSWORD
// ========================================

export const changePassword = async (req, res, next) => {
    try {
        const {
            currentPassword,
            newPassword,
        } = req.body || {};

        if (
            typeof currentPassword !== "string" ||
            typeof newPassword !== "string" ||
            !currentPassword ||
            !newPassword
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "Current password and new password are required.",
            });
        }

        if (Buffer.byteLength(currentPassword, "utf8") > 72) {
            return res.status(400).json({
                success: false,
                message: "Invalid current password.",
            });
        }

        // Validate new password.
        const passwordValidation =
            await validateStrongPassword(newPassword);

        if (!passwordValidation.valid) {
            return res
                .status(passwordValidation.statusCode || 400)
                .json({
                    success: false,
                    message: passwordValidation.message,
                });
        }

        const user = await User.findById(req.user._id)
            .select("+password");

        if (!user || !user.isActive) {
            return res.status(404).json({
                success: false,
                message: "User account not found or inactive.",
            });
        }

        const currentPasswordMatches =
            await user.comparePassword(currentPassword);

        if (!currentPasswordMatches) {
            return res.status(401).json({
                success: false,
                message: "Your current password is incorrect.",
            });
        }

        const samePassword =
            await user.comparePassword(newPassword);

        if (samePassword) {
            return res.status(400).json({
                success: false,
                message:
                    "Your new password must be different from your current password.",
            });
        }

        await Session.updateMany(
            {
                user: user._id,
                status: "active",
            },
            {
                $set: {
                    status: "revoked",
                    revokedAt: new Date(),
                    revokedReason:
                        "Password changed. Please log in again.",
                },
            }
        );

        user.password = newPassword;

        await user.save();

        return res.status(200).json({
            success: true,
            message:
                "Password changed successfully. Please log in again.",
            requiresLogin: true,
        });

    } catch (error) {
        next(error);
    }
};

// ========================================
// LOGOUT
// ========================================

export const logout = async (req, res, next) => {
    try {
        if (!req.session?._id || !req.user?._id) {
            return res.status(401).json({
                success: false,
                message: "No active session found",
            });
        }

        const session = await Session.findOneAndUpdate(
            {
                _id: req.session._id,
                user: req.user._id,
                status: "active",
            },
            {
                $set: {
                    status: "logged-out",
                    loggedOutAt: new Date(),
                },
            },
            {
                new: true,
            }
        );

        if (!session) {
            return res.status(401).json({
                success: false,
                message: "No active session found",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Logout successful",
        });

    } catch (error) {
        next(error);
    }
};
