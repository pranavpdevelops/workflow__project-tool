
import User from "../models/User.js";

// CREATE EMPLOYEE
export const createEmployee = async (req, res, next) => {
    try {
        const { name, email, password, department, designation } = req.body;

        // Validate required fields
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

        // Check existing employee
        const existingUser = await User.findOne({
            email: email.trim().toLowerCase(),
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "An account with this email already exists",
            });
        }

        // Create employee
        // Role is always employee, never taken from req.body
        const employee = await User.create({
            name,
            email,
            password,
            department,
            designation,
            role: "employee",
            createdBy: req.user._id,
        });

        return res.status(201).json({
            success: true,
            message: "Employee created successfully",
            employee,
        });
    } catch (error) {
        next(error);
    }
};

// GET ALL EMPLOYEES
export const getEmployees = async (req, res, next) => {
    try {
        const employees = await User.find({
            role: "employee",
        }).sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: employees.length,
            employees,
        });
    } catch (error) {
        next(error);
    }
};

// GET SINGLE EMPLOYEE
export const getEmployeeById = async (req, res, next) => {
    try {
        const employee = await User.findOne({
            _id: req.params.id,
            role: "employee",
        });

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

// UPDATE EMPLOYEE
export const updateEmployee = async (req, res, next) => {
    try {
        const employee = await User.findOne({
            _id: req.params.id,
            role: "employee",
        });

        if (!employee) {
            return res.status(404).json({
                success: false,
                message: "Employee not found",
            });
        }

        // Update only permitted profile fields
        const allowedFields = [
            "name",
            "department",
            "designation",
        ];

        allowedFields.forEach((field) => {
            if (req.body[field] !== undefined) {
                employee[field] = req.body[field];
            }
        });

        await employee.save();

        return res.status(200).json({
            success: true,
            message: "Employee updated successfully",
            employee,
        });
    } catch (error) {
        next(error);
    }
};

// DEACTIVATE EMPLOYEE
export const deactivateEmployee = async (req, res, next) => {
    try {
        const employee = await User.findOne({
            _id: req.params.id,
            role: "employee",
        });

        if (!employee) {
            return res.status(404).json({
                success: false,
                message: "Employee not found",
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
