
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
} from "./middleware/errormiddleware.js";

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
import aiRoutes from "./routes/aiRoutes.js";

// Socket.IO
import { configureChatSocket } from "./sockets/chatSocket.js";

// Email
import { verifyEmailConnection } from "./config/email.js";

// Scheduled jobs
import { startDeadlineReminderJob } from "./jobs/deadlineReminderJob.js";

// ========================================
// EXPRESS APPLICATION
// ========================================

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 5000;

const isProduction = process.env.NODE_ENV === "production";

// ========================================
// TRUSTED PROXY CONFIGURATION
// ========================================

// Local development: 0
// Production: configure according to your hosting provider.

const proxyHops = Number(process.env.TRUST_PROXY_HOPS || 0);

if (
    !Number.isInteger(proxyHops) ||
    proxyHops < 0 ||
    proxyHops > 5
) {
    throw new Error("Invalid TRUST_PROXY_HOPS configuration");
}

app.set("trust proxy", proxyHops);

// ========================================
// CORS CONFIGURATION
// ========================================

const CLIENT_URL =
    process.env.CLIENT_URL || "";

const configuredOrigins = CLIENT_URL
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

const developmentOrigins = isProduction
    ? []
    : [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ];

const allowedOrigins = [
    ...new Set([
        ...developmentOrigins,
        ...configuredOrigins,
    ]),
];

if (isProduction && allowedOrigins.length === 0) {
    throw new Error(
        "CLIENT_URL must contain your frontend URL in production"
    );
}

const corsOptions = {
    origin: (origin, callback) => {
        // Allow requests without an Origin header
        if (!origin) {
            return callback(null, true);
        }

        if (allowedOrigins.includes(origin)) {
            return callback(null, true);
        }

        console.error("CORS blocked origin:", origin);

        return callback(
            new Error("Origin not allowed by CORS")
        );
    },

    credentials: true,

    methods: [
        "GET",
        "POST",
        "PUT",
        "PATCH",
        "DELETE",
        "OPTIONS",
    ],

    allowedHeaders: [
        "Content-Type",
        "Authorization",
    ],
};

// CORS before rate limiting
app.use(cors(corsOptions));

// Handle preflight requests
app.options(/.*/, cors(corsOptions));

// ========================================
// SECURITY MIDDLEWARE
// ========================================

app.use(helmet());

// ========================================
// GLOBAL RATE LIMITER
// ========================================

const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 1000,

    standardHeaders: true,
    legacyHeaders: false,

    skip: (req) =>
        req.method === "OPTIONS" ||
        req.path.startsWith("/api"),

    message: {
        success: false,
        message: "Too many requests. Please try again later.",
    },
});

app.use(globalLimiter);

// ========================================
// REQUEST BODY LIMITS
// ========================================

app.use(
    express.json({
        limit: "10mb",
    })
);

app.use(
    express.urlencoded({
        extended: true,
        limit: "1mb",
        parameterLimit: 1000,
    })
);

// ========================================
// API RATE LIMITER
// ========================================

const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 500,

    standardHeaders: true,
    legacyHeaders: false,

    skip: (req) => req.method === "OPTIONS",

    message: {
        success: false,
        message: "Too many requests. Please try again later.",
    },
});

app.use("/api", apiLimiter);

// ========================================
// AI RATE LIMITER
// ========================================

// Stricter protection for Gemini API requests.
// This limiter applies in addition to the general API limiter.

const aiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,

    standardHeaders: true,
    legacyHeaders: false,

    skip: (req) => req.method === "OPTIONS",

    message: {
        success: false,
        message: "AI request limit reached. Please try again later.",
    },
});

app.use("/api/ai", aiLimiter);

// ========================================
// SOCKET.IO CONFIGURATION
// ========================================

const io = new Server(server, {
    cors: {
        origin: allowedOrigins,
        credentials: true,
        methods: ["GET", "POST"],
    },

    transports: ["polling", "websocket"],

    allowUpgrades: true,

    pingInterval: 25000,
    pingTimeout: 20000,

    connectTimeout: 45000,
});

// Socket connection diagnostics
io.engine.on("connection_error", (error) => {
    console.error("-----------------------------------");
    console.error("SOCKET ENGINE CONNECTION ERROR");
    console.error("Code:", error.code);
    console.error("Message:", error.message);
    console.error("Context:", error.context);
    console.error("-----------------------------------");
});

io.on("connection", (socket) => {
    console.log("-----------------------------------");
    console.log("Socket connected:", socket.id);
    console.log("Transport:", socket.conn.transport.name);
    console.log("-----------------------------------");

    socket.conn.on("upgrade", (transport) => {
        console.log(
            "Socket upgraded to:",
            transport.name,
            socket.id
        );
    });

    socket.on("disconnect", (reason) => {
        console.log(
            "Socket disconnected:",
            socket.id,
            reason
        );
    });
});

// Make Socket.IO available to controllers and services
app.set("io", io);
globalThis.workflowIO = io;

// Configure chat socket authentication and events
configureChatSocket(io);

// ========================================
// HEALTH CHECK
// ========================================

app.get("/", (req, res) => {
    return res.status(200).json({
        success: true,
        message: "WorkFlow backend is running",
    });
});

// ========================================
// API ROUTES
// ========================================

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
app.use("/api/ai", aiRoutes);

// ========================================
// ERROR HANDLING
// ========================================

// Unknown routes
app.use(notFound);

// Global error handler
app.use(errorHandler);

// ========================================
// START BACKEND SERVER
// ========================================

const startServer = async () => {
    try {
        await connectDB();

        await verifyEmailConnection();

        startDeadlineReminderJob();

        server.listen(PORT, () => {
            console.log("-----------------------------------");
            console.log("WorkFlow Backend Started");
            console.log(`Server: http://localhost:${PORT}`);
            console.log("MongoDB: Connected");
            console.log("Socket.IO: Enabled");
            console.log("WebSocket Upgrade: Enabled");
            console.log("Real-time Notifications: Enabled");
            console.log("Email: Configured");
            console.log("Deadline Scheduler: Started");
            console.log("Allowed Origins:", allowedOrigins);
            console.log("Trusted Proxy Hops:", proxyHops);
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
