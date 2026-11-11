
import mongoose from "mongoose";
import User from "../models/User.js";
import { createActivity } from "../services/activityService.js";

// Create a new employee
export const createEmployee = async (req, res, next) => {
    try {
        const {
            name,
            email,
            password,
            department,
            designation,
        } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "Name, email and password are required",
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters",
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

        const employee = await User.create({
            name,
            email: normalizedEmail,
            password,
            role: "employee",
            department,
            designation,
            createdBy: req.user._id,
        });

        // Record employee creation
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

        const employeeData = employee.toObject();
        delete employeeData.password;

        return res.status(201).json({
            success: true,
            message: "Employee created successfully",
            employee: employeeData,
        });
    } catch (error) {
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
            employee,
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

        const employeeData = employee.toObject();
        delete employeeData.password;

        return res.status(200).json({
            success: true,
            message: "Employee updated successfully",
            employee: employeeData,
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
