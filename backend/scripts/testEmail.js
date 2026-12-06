
import "dotenv/config";
import emailTransporter from "../config/email.js";

const testEmail = async () => {
    try {
        const apiKey = process.env.RESEND_API_KEY?.trim();
        const fromEmail = process.env.RESEND_FROM_EMAIL?.trim();

        if (!apiKey) {
            throw new Error("RESEND_API_KEY is missing from .env");
        }

        if (!fromEmail) {
            throw new Error("RESEND_FROM_EMAIL is missing from .env");
        }

        // Use a separate recipient variable for testing.
        const recipient = process.env.TEST_EMAIL_TO?.trim();

        if (!recipient) {
            throw new Error(
                "TEST_EMAIL_TO is missing from .env"
            );
        }

        console.log("Sending WorkFlow test email through Resend...");

        const result = await emailTransporter.sendMail({
            from: fromEmail,
            to: recipient,
            subject: "WorkFlow Email Test",
            text: "Your WorkFlow email configuration is working.",
            html: `
                <div style="
                    font-family: Arial, sans-serif;
                    padding: 25px;
                    background: #f1f5f9;
                ">
                    <div style="
                        max-width: 500px;
                        margin: auto;
                        padding: 25px;
                        background: #ffffff;
                        border-radius: 12px;
                    ">
                        <h2 style="color: #2563eb;">
                            WorkFlow Email Test
                        </h2>

                        <p>
                            Your WorkFlow email service has successfully
                            connected to Resend.
                        </p>

                        <p style="color: #64748b;">
                            This is a test email from your WorkFlow backend.
                        </p>
                    </div>
                </div>
            `,
        });

        console.log("Test email accepted by Resend.");
        console.log("Message ID:", result.messageId);

    } catch (error) {
        console.error("Email test failed:", error.message);
        process.exitCode = 1;
    }
};

testEmail();
