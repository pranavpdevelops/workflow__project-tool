
import "dotenv/config";

import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import http from "http";
import { Server } from "socket.io";

import connectDB from "./config/db.js";

import {
    notFound,
    errorHandler,
} from "./middleware/errorMiddleware.js";

// Routes
import authRoutes from "./routes/authroutes.js";
import employeeRoutes from "./routes/employeeroutes.js";
import projectRoutes from "./routes/projectRoutes.js";
import taskRoutes from "./routes/taskRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import employeeTaskRoutes from "./routes/employeeTaskRoutes.js";
import activityRoutes from "./routes/activityRoutes.js";
import bugReportRoutes from "./routes/bugReportRoutes.js";
import employeeBugRoutes from "./routes/employeeBugRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import chatAttachmentRoutes from "./routes/chatAttachmentRoutes.js";
import chatStatusRoutes from "./routes/chatStatusRoutes.js";
import sessionRoutes from "./routes/sessionRoutes.js";
import employeeProjectRoutes from "./routes/employeeProjectRoutes.js";

// Socket.IO
import { configureChatSocket } from "./sockets/chatSocket.js";

// Email
import { verifyEmailConnection } from "./config/email.js";

// Scheduled jobs
import { startDeadlineReminderJob } from "./jobs/deadlineReminderJob.js";

// Create Express application
const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 5000;

const CLIENT_URL =
    process.env.CLIENT_URL || "http://localhost:5173";

const allowedOrigins = CLIENT_URL
    .split(",")
    .map((origin) => origin.trim());

// Security middleware
app.use(helmet());

app.use(
    cors({
        origin: allowedOrigins,
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    })
);

// Body parser
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// Static file uploads

// API rate limiter
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 200,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many requests. Please try again later.",
    },
});

app.use("/api", apiLimiter);

// Socket.IO configuration
const io = new Server(server, {
    cors: {
        origin: allowedOrigins,
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    },
});

// Make Socket.IO available to Express controllers and services
app.set("io", io);

// Make Socket.IO available to notificationService.js
globalThis.workflowIO = io;

// Configure chat socket authentication and events
configureChatSocket(io);

// Health check
app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "WorkFlow backend is running",
    });
});

// API routes
app.use("/api/auth", authRoutes);

app.use("/api/employees", employeeRoutes);

app.use("/api/projects", projectRoutes);

app.use("/api/tasks", taskRoutes);

app.use("/api/notifications", notificationRoutes);

app.use("/api/employee/tasks", employeeTaskRoutes);

app.use("/api/activities", activityRoutes);

app.use("/api/bug-reports", bugReportRoutes);

app.use("/api/employee/bugs", employeeBugRoutes);

app.use("/api/chat", chatRoutes);

app.use("/api/chat", chatAttachmentRoutes);

app.use("/api/chat", chatStatusRoutes);

app.use("/api/employee/projects", employeeProjectRoutes);

app.use("/api/sessions", sessionRoutes);


// Handle unknown routes
app.use(notFound);

// Global error handler
app.use(errorHandler);

// Start backend server
const startServer = async () => {
    try {
        // Connect MongoDB
        await connectDB();

        // Verify email connection
        await verifyEmailConnection();

        // Start deadline reminder scheduler
        startDeadlineReminderJob();

        // Start HTTP and Socket.IO server
        server.listen(PORT, () => {
            console.log("-----------------------------------");
            console.log("WorkFlow Backend Started");
            console.log(`Server: http://localhost:${PORT}`);
            console.log("MongoDB: Connected");
            console.log("Socket.IO: Enabled");
            console.log("Real-time Notifications: Enabled");
            console.log("Email: Configured");
            console.log("Deadline Scheduler: Started");
            console.log(
                "Environment:",
                process.env.NODE_ENV || "development"
            );
            console.log("-----------------------------------");
        });
    } catch (error) {
        console.error(
            "Failed to start WorkFlow server:",
            error.message
        );

        process.exit(1);
    }
};

startServer();
