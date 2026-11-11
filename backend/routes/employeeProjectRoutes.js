
import express from "express";

import { getMyProjects } from "../controllers/projectController.js";

import protect from "../middleware/authmiddleware.js";
import authorizeRoles from "../middleware/rolemiddleware.js";

const router = express.Router();

// Only authenticated employees can access their projects
router.use(protect, authorizeRoles("employee"));

// Get all projects assigned to the logged-in employee
router.get("/my-projects", getMyProjects);

export default router;
