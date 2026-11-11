
import express from "express";

import {
    getAllSessions,
    revokeSession,
} from "../controllers/sessionController.js";

import protect from "../middleware/authmiddleware.js";
import authorizeRoles from "../middleware/rolemiddleware.js";

const router = express.Router();

// All session management routes require Admin authentication
router.use(protect, authorizeRoles("admin"));

// Get all user sessions
router.get("/", getAllSessions);

// Revoke a user's active session
router.patch("/:sessionId/revoke", revokeSession);

export default router;
