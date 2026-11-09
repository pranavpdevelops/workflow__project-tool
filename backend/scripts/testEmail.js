
import dotenv from "dotenv";
import emailTransporter from "../config/email.js";

dotenv.config();

const testEmail = async () => {
    try {
        if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
            throw new Error("Email credentials are missing from .env");
        }

        await emailTransporter.verify();

        const result = await emailTransporter.sendMail({
            from:
                process.env.EMAIL_FROM ||
                process.env.EMAIL_USER,
            to: process.env.EMAIL_USER,
            subject: "WorkFlow Email Test",
            text: "Your WorkFlow email configuration is working.",
            html: `
        <h2>WorkFlow Email Test</h2>
        <p>Your email configuration is working successfully.</p>
      `,
        });

        console.log("Test email sent successfully.");
        console.log("Message ID:", result.messageId);
    } catch (error) {
        console.error("Email test failed:", error.message);
        process.exitCode = 1;
    }
};

testEmail();
