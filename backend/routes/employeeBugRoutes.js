
import express from "express";

import {
    getAssignedBugs,
    addBugUpdate,
} from "../controllers/employeeBugController.js";

import protect from "../middleware/authmiddleware.js";
import authorizeRoles from "../middleware/rolemiddleware.js";

const router = express.Router();

router.use(protect, authorizeRoles("employee"));

router.get("/assigned", getAssignedBugs);
router.patch("/:id/updates", addBugUpdate);

export default router;
