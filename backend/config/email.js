
import "dotenv/config";
import { Resend } from "resend";

// ========================================
// RESEND CONFIGURATION
// ========================================

const RESEND_API_KEY = process.env.RESEND_API_KEY?.trim();

const RESEND_FROM_EMAIL =
    process.env.RESEND_FROM_EMAIL?.trim() || "onboarding@resend.dev";

// ========================================
// CREATE RESEND CLIENT
// ========================================

const createResendClient = () => {
    if (!RESEND_API_KEY) {
        throw new Error("RESEND_API_KEY is not configured.");
    }

    return new Resend(RESEND_API_KEY);
};

// ========================================
// VERIFY EMAIL CONNECTION
// ========================================

export const verifyEmailConnection = async () => {
    if (!RESEND_API_KEY) {
        console.warn(
            "Email service disabled: RESEND_API_KEY is not configured."
        );

        return false;
    }

    if (!RESEND_FROM_EMAIL) {
        console.warn(
            "Email service disabled: RESEND_FROM_EMAIL is not configured."
        );

        return false;
    }

    try {
        createResendClient();

        console.log("Resend email service configured successfully.");

        return true;
    } catch (error) {
        console.error("Resend configuration failed:", {
            message: error.message,
        });

        return false;
    }
};

// ========================================
// SEND EMAIL
// Nodemailer-compatible sendMail interface
// ========================================

const emailTransporter = {
    sendMail: async (mailOptions) => {
        if (!RESEND_API_KEY) {
            throw new Error("Email service is not configured.");
        }

        if (!mailOptions?.to || !mailOptions?.subject) {
            throw new Error("Email recipient and subject are required.");
        }

        const resend = createResendClient();

        const { data, error } = await resend.emails.send({
            ...mailOptions,
            from: mailOptions.from || RESEND_FROM_EMAIL,
            to: mailOptions.to,
        });

        if (error) {
            console.error("Resend email sending failed:", {
                message: error.message,
                name: error.name,
            });

            throw new Error("Failed to send email.");
        }

        console.log("Email sent successfully:", data.id);

        return {
            messageId: data.id,
            accepted: Array.isArray(mailOptions.to)
                ? mailOptions.to
                : [mailOptions.to],
            rejected: [],
            response: "Email accepted by Resend",
        };
    },
};

// ========================================
// EXPORT EMAIL SERVICE
// ========================================

export default emailTransporter;
