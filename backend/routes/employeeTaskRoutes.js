
import express from "express";

import {
    acceptTask,
    rejectTask,
    getMyTasks,
    updateMyTaskProgress,
} from "../controllers/employeeTaskController.js";

import protect from "../middleware/authmiddleware.js";
import authorizeRoles from "../middleware/rolemiddleware.js";

const router = express.Router();

// Authentication and Employee authorization
router.use(protect, authorizeRoles("employee"));

// Get logged-in employee's tasks
router.get("/my-tasks", getMyTasks);

// Accept assigned task
router.patch("/:id/accept", acceptTask);

// Reject assigned task
router.patch("/:id/reject", rejectTask);

// Update accepted task progress
router.patch("/:id/progress", updateMyTaskProgress);

export default router;
