
import "dotenv/config";
import nodemailer from "nodemailer";

const emailTransporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST || "smtp.gmail.com",
    port: Number(process.env.EMAIL_PORT) || 587,
    secure: process.env.EMAIL_SECURE === "true",
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
    },
});

export const verifyEmailConnection = async () => {
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
        console.warn("Email credentials are not configured.");
        return false;
    }

    try {
        await emailTransporter.verify();
        console.log("Email service connected successfully.");
        return true;
    } catch (error) {
        console.error("Email connection failed:", error.message);
        return false;
    }
};

export default emailTransporter;
