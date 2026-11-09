
import express from "express";

import {
    login,
    getMe,
    logout,
} from "../controllers/authcontrollers.js";

import protect from "../middleware/authmiddleware.js";

const router = express.Router();

router.post("/login", login);

router.get("/me", protect, getMe);

router.post("/logout", protect, logout);

export default router;
