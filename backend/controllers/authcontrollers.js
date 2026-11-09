
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Session from "../models/Session.js";

// Convert JWT expiration settings into milliseconds
const getExpirationDate = (expiresIn) => {
    if (typeof expiresIn === "number") {
        return new Date(Date.now() + expiresIn * 1000);
    }

    const match = String(expiresIn).match(/^(\d+)(s|m|h|d)$/);

    if (!match) {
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

// Generate JWT with user ID and session ID
const generateToken = (userId, sessionId, expiresIn) => {
    if (!process.env.JWT_SECRET) {
        throw new Error("JWT_SECRET is not configured");
    }

    return jwt.sign(
        {
            id: userId,
            sid: sessionId,
        },
        process.env.JWT_SECRET,
        {
            expiresIn,
        }
    );
};

// Login
export const login = async (req, res, next) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required",
            });
        }

        const user = await User.findOne({
            email: email.trim().toLowerCase(),
        }).select("+password");

        if (!user || !(await user.comparePassword(password))) {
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

        const expiresIn = process.env.JWT_EXPIRES_IN || "1d";

        const session = new Session({
            user: user._id,
            status: "active",
            ipAddress: req.ip || "",
            userAgent: req.get("user-agent") || "",
            deviceInfo: req.get("sec-ch-ua-platform") || "",
            lastActivityAt: new Date(),
            expiresAt: getExpirationDate(expiresIn),
        });

        const token = generateToken(
            user._id,
            session._id,
            expiresIn
        );

        await session.save();

        const userData = user.toObject();
        delete userData.password;

        return res.status(200).json({
            success: true,
            message: "Login successful",
            token,
            user: userData,
            sessionId: session._id,
        });
    } catch (error) {
        next(error);
    }
};

// Get current logged-in user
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

// Logout
export const logout = async (req, res, next) => {
    try {
        if (!req.session) {
            return res.status(401).json({
                success: false,
                message: "No active session found",
            });
        }

        await Session.findOneAndUpdate(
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
            }
        );

        return res.status(200).json({
            success: true,
            message: "Logout successful",
        });
    } catch (error) {
        next(error);
    }
};
