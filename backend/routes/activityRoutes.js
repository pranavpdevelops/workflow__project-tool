
import express from "express";

import {
    getAllActivities,
    getMyActivities,
    getEmployeeActivities,
} from "../controllers/activityController.js";

import protect from "../middleware/authmiddleware.js";
import authorizeRoles from "../middleware/rolemiddleware.js";

const router = express.Router();

// All activity routes require authentication
router.use(protect);

// Employee: view own activities
router.get("/my-activities", authorizeRoles("employee"), getMyActivities);

// Admin: view all activities
router.get("/", authorizeRoles("admin"), getAllActivities);

// Admin: view one employee's activities
router.get(
    "/employee/:employeeId",
    authorizeRoles("admin"),
    getEmployeeActivities
);

export default router;
