
import mongoose from "mongoose";

// Handle requests to routes that do not exist
export const notFound = (req, res, next) => {
    const error = new Error(`Route not found: ${req.originalUrl}`);

    res.status(404);
    next(error);
};

// Handle all application errors
export const errorHandler = (err, req, res, next) => {
    // If response has already started, pass error to Express
    if (res.headersSent) {
        return next(err);
    }

    let statusCode = res.statusCode === 200 ? 500 : res.statusCode;
    let message = err.message || "Internal Server Error";

    // Handle invalid MongoDB ObjectId
    if (err instanceof mongoose.Error.CastError) {
        statusCode = 400;
        message = "Invalid resource ID";
    }

    // Handle MongoDB duplicate key error
    if (err.code === 11000) {
        statusCode = 409;
        message = "This record already exists";
    }

    // Handle Mongoose validation errors
    if (err instanceof mongoose.Error.ValidationError) {
        statusCode = 400;
        message = Object.values(err.errors)
            .map((item) => item.message)
            .join(", ");
    }

    console.error("Backend Error:", err);

    res.status(statusCode).json({
        success: false,
        message,
        ...(process.env.NODE_ENV === "development" && {
            stack: err.stack,
        }),
    });
};
