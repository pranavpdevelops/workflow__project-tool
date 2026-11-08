
import express from "express";

import {
    login,
    getMe,
} from "../controllers/authcontrollers.js";

import protect from "../middleware/authmiddleware.js";

const router = express.Router();

// Public route: Login
router.post("/login", login);

// Protected route: Get logged-in user
router.get("/me", protect, getMe);

export default router;
