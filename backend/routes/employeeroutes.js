
import express from "express";

import {
    createEmployee,
    resendEmployeeSetupEmail,
    getEmployees,
    getEmployeeById,
    updateEmployee,
    deactivateEmployee,
    activateEmployee,
} from "../controllers/employeecontroller.js";

import protect from "../middleware/authmiddleware.js";
import authorizeRoles from "../middleware/rolemiddleware.js";

const router = express.Router();

// All employee routes require an authenticated Admin
router.use(protect, authorizeRoles("admin"));

// Create employee
router.post("/", createEmployee);

// Resend password setup email
router.post("/:id/resend-setup-email", resendEmployeeSetupEmail);

// Get all employees
router.get("/", getEmployees);

// Get one employee
router.get("/:id", getEmployeeById);

// Update employee details
router.put("/:id", updateEmployee);

// Deactivate employee
router.patch("/:id/deactivate", deactivateEmployee);

// Activate employee
router.patch("/:id/activate", activateEmployee);

export default router;
