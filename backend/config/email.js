
import "dotenv/config";
import nodemailer from "nodemailer";

// ========================================
// SMTP CONFIGURATION
// ========================================

const SMTP_HOST = process.env.EMAIL_HOST?.trim() || "smtp.gmail.com";

const SMTP_PORT = Number(process.env.EMAIL_PORT || 587);

if (
    !Number.isInteger(SMTP_PORT) ||
    SMTP_PORT < 1 ||
    SMTP_PORT > 65535
) {
    throw new Error("Invalid EMAIL_PORT configuration.");
}

// Port 465 uses implicit TLS.
// Port 587 normally uses STARTTLS.
const SMTP_SECURE =
    process.env.EMAIL_SECURE === undefined
        ? SMTP_PORT === 465
        : process.env.EMAIL_SECURE === "true";

const hasEmailCredentials = Boolean(
    process.env.EMAIL_USER?.trim() &&
    process.env.EMAIL_PASS?.trim()
);

// ========================================
// CREATE EMAIL TRANSPORTER
// ========================================

const emailTransporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_SECURE,

    ...(hasEmailCredentials && {
        auth: {
            user: process.env.EMAIL_USER.trim(),
            pass: process.env.EMAIL_PASS.trim(),
        },
    }),

    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 20000,

    tls: {
        minVersion: "TLSv1.2",
    },
});

// ========================================
// VERIFY EMAIL CONNECTION
// ========================================

export const verifyEmailConnection = async () => {
    if (!hasEmailCredentials) {
        console.warn(
            "Email service disabled: SMTP credentials are not configured."
        );

        return false;
    }

    try {
        await emailTransporter.verify();

        console.log("Email service connected successfully.");

        return true;
    } catch (error) {
        // Do not expose credentials or detailed SMTP responses.
        console.error("Email connection verification failed:", {
            code: error.code,
            command: error.command,
        });

        return false;
    }
};

// ========================================
// EXPORT TRANSPORTER
// ========================================

export default emailTransporter;
