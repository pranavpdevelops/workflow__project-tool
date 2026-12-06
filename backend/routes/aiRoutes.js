import express from "express";

import protect from "../middleware/authmiddleware.js";
import authorizeRoles from "../middleware/rolemiddleware.js";

import {
    chatWithAI,
    getTaskInsights,
} from "../controllers/aiController.js";

const router = express.Router();

// Protect all AI routes
router.use(protect, authorizeRoles("admin", "employee"));

// AI Assistant chat
router.post("/chat", chatWithAI);

// AI Task and Project Insights
router.get("/insights", getTaskInsights);

export default router;