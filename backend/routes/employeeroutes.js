import express from "express";

import {
    createEmployee,
    getEmployees,
    getEmployeeById,
    updateEmployee,
    deactivateEmployee,
} from "../controllers/employeecontroller.js";

import protect from "../middleware/authmiddleware.js";
import authorizeRoles from "../middleware/rolemiddleware.js";

const router = express.Router();

// All employee routes require an authenticated Admin
router.use(protect, authorizeRoles("admin"));

// Create a new employee
router.post("/", createEmployee);

// Get all employees
router.get("/", getEmployees);

// Get one employee by ID
router.get("/:id", getEmployeeById);

// Update employee details
router.put("/:id", updateEmployee);

// Deactivate an employee
router.patch("/:id/deactivate", deactivateEmployee);

export default router;