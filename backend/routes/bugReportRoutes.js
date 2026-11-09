
import express from "express";

import {
    createBugReport,
    getMyBugReports,
    getAllBugReports,
    getBugReportById,
    updateBugReport,
} from "../controllers/bugReportController.js";

import protect from "../middleware/authmiddleware.js";
import authorizeRoles from "../middleware/rolemiddleware.js";

const router = express.Router();

// All routes require authentication
router.use(protect);

// Employee: create a bug report
router.post(
    "/",
    authorizeRoles("employee"),
    createBugReport
);

// Employee: view own bug reports
router.get(
    "/my",
    authorizeRoles("employee"),
    getMyBugReports
);

// Admin: view all bug reports
router.get(
    "/",
    authorizeRoles("admin"),
    getAllBugReports
);

// Admin and Employee: view a single report (access is checked in controller)
router.get("/:id", getBugReportById);

// Admin: update a bug report
router.patch(
    "/:id",
    authorizeRoles("admin"),
    updateBugReport
);

export default router;
