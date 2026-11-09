
import "dotenv/config";
import { sendNotificationEmail } from "../services/emailService.js";

const testEmailTemplate = async () => {
    const result = await sendNotificationEmail({
        to: process.env.EMAIL_USER,
        name: "WorkFlow Test User",
        title: "Email Template Test",
        message: "Your reusable WorkFlow email template is working successfully.",
        link: "/login",
    });

    if (result.success) {
        console.log("Email template test successful!");
    } else {
        console.error("Email template test failed:", result.error || "Email skipped");
        process.exitCode = 1;
    }
};

testEmailTemplate();
