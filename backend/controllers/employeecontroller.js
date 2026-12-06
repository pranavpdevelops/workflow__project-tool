
import mongoose from "mongoose";
import crypto from "crypto";

import User from "../models/User.js";
import { createActivity } from "../services/activityService.js";
import {
    sendEmployeePasswordSetupEmail,
} from "../services/emailService.js";

// Helper: remove sensitive fields from employee response
const getSafeEmployeeData = (employee) => {
    const employeeData = employee.toObject();

    delete employeeData.password;
    delete employeeData.passwordSetupTokenHash;
    delete employeeData.passwordSetupExpiresAt;

    return employeeData;
};

// Helper: generate a secure password setup token
const generatePasswordSetupToken = () => {
    const setupToken = crypto.randomBytes(32).toString("hex");

    const setupTokenHash = crypto
        .createHash("sha256")
        .update(setupToken)
        .digest("hex");

    const setupTokenExpiry = new Date(
        Date.now() + 30 * 60 * 1000
    );

    return {
        setupToken,
        setupTokenHash,
        setupTokenExpiry,
    };
};

// Helper: send password setup email
const sendPasswordSetupEmail = async (employee, setupToken) => {
    const frontendUrl = process.env.CLIENT_URL?.replace(/\/+$/, "");

    if (!frontendUrl) {
        return {
            success: false,
            error: "FRONTEND_URL is not configured",
        };
    }

    const setupUrl =
        `${frontendUrl}/setup-password?token=${encodeURIComponent(setupToken)}`;

    return await sendEmployeePasswordSetupEmail({
        to: employee.email,
        name: employee.name,
        setupUrl,
    });
};

// Create a new employee and send password setup email
export const createEmployee = async (req, res, next) => {
    try {
        const {
            name,
            email,
            department,
            designation,
        } = req.body;

        if (!name?.trim() || !email?.trim()) {
            return res.status(400).json({
                success: false,
                message: "Employee name and email are required",
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const existingEmployee = await User.findOne({
            email: normalizedEmail,
        });

        if (existingEmployee) {
            return res.status(409).json({
                success: false,
                message: "An account with this email already exists",
            });
        }

        // Generate an internal password that is never shared
        const internalPassword = crypto.randomBytes(48).toString("hex");

        const {
            setupToken,
            setupTokenHash,
            setupTokenExpiry,
        } = generatePasswordSetupToken();

        const employee = await User.create({
            name: name.trim(),
            email: normalizedEmail,
            password: internalPassword,
            role: "employee",
            department: department?.trim() || "",
            designation: designation?.trim() || "",
            createdBy: req.user._id,
            isPasswordSetupComplete: false,
            passwordSetupTokenHash: setupTokenHash,
            passwordSetupExpiresAt: setupTokenExpiry,
        });

        try {
            await createActivity({
                user: req.user._id,
                action: "employee-created",
                description: `Admin created employee ${employee.name}`,
                entityType: "User",
                entityId: employee._id,
                ipAddress: req.ip,
                metadata: {
                    employeeName: employee.name,
                    employeeEmail: employee.email,
                },
            });
        } catch (activityError) {
            console.error(
                "Employee activity logging failed:",
                activityError.message
            );
        }

        const emailResult = await sendPasswordSetupEmail(
            employee,
            setupToken
        );

        return res.status(201).json({
            success: true,
            message: emailResult.success
                ? "Employee created successfully. Password setup email sent."
                : "Employee created successfully, but the setup email could not be sent. Please resend it later.",
            emailSent: emailResult.success,
            employee: getSafeEmployeeData(employee),
        });
    } catch (error) {
        next(error);
    }
};

// Resend password setup email

export const resendEmployeeSetupEmail = async (req, res, next) => {
    try {
        console.log("========== RESEND SETUP REQUEST ==========");
        console.log("Employee ID:", req.params.id);

        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid employee ID",
            });
        }

        const employee = await User.findOne({
            _id: id,
            role: "employee",
        });

        if (!employee) {
            return res.status(404).json({
                success: false,
                message: "Employee not found",
            });
        }

        if (!employee.isActive) {
            return res.status(400).json({
                success: false,
                message: "Cannot resend setup email to a deactivated employee",
            });
        }

        if (employee.isPasswordSetupComplete !== false) {
            return res.status(400).json({
                success: false,
                message: "This employee has already completed password setup",
            });
        }

        console.log("Employee found:", employee.email);

        // Generate a new secure setup token
        const {
            setupToken,
            setupTokenHash,
            setupTokenExpiry,
        } = generatePasswordSetupToken();

        employee.passwordSetupTokenHash = setupTokenHash;
        employee.passwordSetupExpiresAt = setupTokenExpiry;

        await employee.save();

        console.log("New setup token saved successfully.");

        // Send setup email
        console.log("Calling sendPasswordSetupEmail...");

        const emailResult = await sendPasswordSetupEmail(
            employee,
            setupToken
        );

        console.log("Email service returned:", emailResult);

        // Log activity separately
        try {
            await createActivity({
                user: req.user._id,
                action: "employee-setup-email-resent",
                description: `Admin resent password setup email to ${employee.name}`,
                entityType: "User",
                entityId: employee._id,
                ipAddress: req.ip,
                metadata: {
                    employeeName: employee.name,
                    employeeEmail: employee.email,
                    emailSent: emailResult.success,
                },
            });
        } catch (activityError) {
            console.error("Activity logging failed:", activityError.message);
        }

        if (!emailResult.success) {
            return res.status(500).json({
                success: false,
                emailSent: false,
                message: "Setup email could not be sent.",
                error: emailResult.error || "Unknown email error",
            });
        }

        return res.status(200).json({
            success: true,
            emailSent: true,
            message: "Password setup email resent successfully.",
        });

    } catch (error) {
        console.error("Resend setup controller error:", error);
        next(error);
    }
};


// Get all employees
export const getEmployees = async (req, res, next) => {
    try {
        const employees = await User.find({
            role: "employee",
        })
            .select("-password")
            .populate("createdBy", "name email")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: employees.length,
            employees,
        });
    } catch (error) {
        next(error);
    }
};

// Get one employee by ID
export const getEmployeeById = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid employee ID",
            });
        }

        const employee = await User.findOne({
            _id: id,
            role: "employee",
        })
            .select("-password")
            .populate("createdBy", "name email");

        if (!employee) {
            return res.status(404).json({
                success: false,
                message: "Employee not found",
            });
        }

        return res.status(200).json({
            success: true,
            employee: getSafeEmployeeData(employee),
        });
    } catch (error) {
        next(error);
    }
};

// Update employee details
export const updateEmployee = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid employee ID",
            });
        }

        const employee = await User.findOne({
            _id: id,
            role: "employee",
        });

        if (!employee) {
            return res.status(404).json({
                success: false,
                message: "Employee not found",
            });
        }

        const allowedFields = [
            "name",
            "department",
            "designation",
        ];

        let hasUpdates = false;

        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                employee[field] = req.body[field];
                hasUpdates = true;
            }
        }

        if (!hasUpdates) {
            return res.status(400).json({
                success: false,
                message: "No valid update fields provided",
            });
        }

        await employee.save();

        return res.status(200).json({
            success: true,
            message: "Employee updated successfully",
            employee: getSafeEmployeeData(employee),
        });
    } catch (error) {
        next(error);
    }
};

// Deactivate an employee
export const deactivateEmployee = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid employee ID",
            });
        }

        const employee = await User.findOne({
            _id: id,
            role: "employee",
        });

        if (!employee) {
            return res.status(404).json({
                success: false,
                message: "Employee not found",
            });
        }

        if (!employee.isActive) {
            return res.status(400).json({
                success: false,
                message: "Employee is already deactivated",
            });
        }

        employee.isActive = false;
        await employee.save();

        return res.status(200).json({
            success: true,
            message: "Employee deactivated successfully",
        });
    } catch (error) {
        next(error);
    }
};

// Activate an employee
export const activateEmployee = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid employee ID",
            });
        }

        const employee = await User.findOne({
            _id: id,
            role: "employee",
        });

        if (!employee) {
            return res.status(404).json({
                success: false,
                message: "Employee not found",
            });
        }

        if (employee.isActive) {
            return res.status(400).json({
                success: false,
                message: "Employee is already active",
            });
        }

        employee.isActive = true;
        await employee.save();

        return res.status(200).json({
            success: true,
            message: "Employee activated successfully",
        });
    } catch (error) {
        next(error);
    }
};
