import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";

import connectDB from "./config/db.js";

import authRoutes from "./routes/authroutes.js";
import employeeRoutes from "./routes/employeeroutes.js";

import {
    notFound,
    errorHandler,
} from "./middleware/errorMiddleware.js";

// Load environment variables
dotenv.config();

const app = express();

// Security middleware
app.use(helmet());

// CORS configuration
app.use(
    cors({
        origin: process.env.CLIENT_URL || "http://localhost:5173",
        credentials: true,
    })
);

// Parse JSON request bodies
app.use(express.json());

// API rate limiter
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    standardHeaders: "draft-7",
    legacyHeaders: false,
});

app.use("/api", apiLimiter);

// Main route
app.get("/", (req, res) => {
    res.send("Welcome to WorkFlow Backend!");
});

// Health check
app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "WorkFlow API is running successfully",
    });
});

// Authentication routes
app.use("/api/auth", authRoutes);

// Employee management routes
app.use("/api/employees", employeeRoutes);

// Handle unknown routes
app.use(notFound);

// Global error handler
app.use(errorHandler);

// Server port
const PORT = process.env.PORT || 5000;

// Start server after database connection
const startServer = async () => {
    try {
        await connectDB();

        app.listen(PORT, () => {
            console.log(`WorkFlow server running on port ${PORT}`);
        });
    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
};

startServer();