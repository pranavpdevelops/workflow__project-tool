
import mongoose from "mongoose";

// Handle requests to routes that do not exist
export const notFound = (req, res, next) => {
    const error = new Error(`Route not found: ${req.originalUrl}`);

    error.statusCode = 404;
    next(error);
};

// Handle all application errors
export const errorHandler = (err, req, res, next) => {
    // If response has already started, pass error to Express
    if (res.headersSent) {
        return next(err);
    }

    const isDevelopment = process.env.NODE_ENV === "development";

    let statusCode =
        err.statusCode ||
        err.status ||
        (res.statusCode !== 200 ? res.statusCode : 500);

    let message = err.message || "Internal Server Error";

    // Invalid MongoDB ObjectId
    if (err instanceof mongoose.Error.CastError) {
        statusCode = 400;
        message = "Invalid resource ID";
    }

    // MongoDB duplicate key error
    else if (err.code === 11000) {
        statusCode = 409;
        message = "This record already exists";
    }

    // Mongoose validation error
    else if (err instanceof mongoose.Error.ValidationError) {
        statusCode = 400;
        message = Object.values(err.errors)
            .map((item) => item.message)
            .join(", ");
    }

    // Invalid JSON request body
    else if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
        statusCode = 400;
        message = "Invalid JSON request body";
    }

    // Multer upload errors
    else if (err.name === "MulterError") {
        statusCode = err.code === "LIMIT_FILE_SIZE" ? 413 : 400;

        message =
            err.code === "LIMIT_FILE_SIZE"
                ? "Uploaded file is too large"
                : "File upload failed";
    }

    // Prevent invalid HTTP status codes
    if (
        !Number.isInteger(statusCode) ||
        statusCode < 400 ||
        statusCode > 599
    ) {
        statusCode = 500;
    }

    // Hide unexpected internal errors in production
    if (statusCode >= 500 && !isDevelopment) {
        message = "Internal Server Error";
    }

    // Log detailed error information on the backend
    console.error("Backend Error:", {
        message: err.message,
        statusCode,
        path: req.originalUrl,
        method: req.method,
        ...(isDevelopment && { stack: err.stack }),
    });

    res.status(statusCode).json({
        success: false,
        message,
        ...(isDevelopment && {
            stack: err.stack,
        }),
    });
};
