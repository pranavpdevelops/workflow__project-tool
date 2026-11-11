
import express from "express";

import {
    createTask,
    getTasks,
    getTaskById,
    updateTask,
    deleteTask,
    reassignRejectedTask,
} from "../controllers/taskController.js";

import protect from "../middleware/authmiddleware.js";
import authorizeRoles from "../middleware/rolemiddleware.js";

const router = express.Router();

// All task management routes require Admin authentication
router.use(protect, authorizeRoles("admin"));

// Create and assign a task
router.post("/", createTask);

// Get all tasks
router.get("/", getTasks);

// Get one task
router.get("/:id", getTaskById);

// Update task details
router.put("/:id", updateTask);

// Reassign a rejected task to the same employee
router.patch("/:id/reassign", reassignRejectedTask);

// Delete task
router.delete("/:id", deleteTask);

export default router;
