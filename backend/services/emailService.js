
import emailTransporter from "../config/email.js";
import { notificationEmailTemplate } from "../utils/emailUtils.js";

// ========================================
// HTML ESCAPING
// ========================================

const escapeHtml = (value = "") => {
    return String(value).replace(/[&<>"']/g, (character) => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
        };

        return entities[character];
    });
};

// ========================================
// EMAIL VALIDATION
// ========================================

const isValidEmail = (email) => {
    return (
        typeof email === "string" &&
        email.length <= 254 &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    );
};

// Allow only HTTP and HTTPS setup URLs.
const isSafeSetupUrl = (value) => {
    try {
        const url = new URL(value);

        return (
            ["http:", "https:"].includes(url.protocol) &&
            !url.username &&
            !url.password
        );
    } catch {
        return false;
    }
};

// ========================================
// COMMON EMAIL SENDER
// ========================================

const sendEmail = async ({ to, subject, html, text }) => {
    try {
        if (!process.env.RESEND_API_KEY?.trim()) {
            console.error("Resend API key is not configured.");

            return {
                success: false,
                error: "Email service is not configured.",
            };
        }

        if (!process.env.RESEND_FROM_EMAIL?.trim()) {
            console.error("Resend sender email is not configured.");

            return {
                success: false,
                error: "Email sender is not configured.",
            };
        }

        if (!isValidEmail(to)) {
            return {
                success: false,
                error: "A valid recipient email address is required.",
            };
        }

        if (typeof subject !== "string" || !subject.trim()) {
            return {
                success: false,
                error: "Email subject is required.",
            };
        }

        // Prevent newline characters in email subjects.
        const safeSubject = subject
            .replace(/[\r\n]/g, " ")
            .trim()
            .slice(0, 200);

        if (!safeSubject) {
            return {
                success: false,
                error: "Invalid email subject.",
            };
        }

        if (
            (typeof html !== "string" || !html.trim()) &&
            (typeof text !== "string" || !text.trim())
        ) {
            return {
                success: false,
                error: "Email content is required.",
            };
        }

        const result = await emailTransporter.sendMail({
            from: process.env.RESEND_FROM_EMAIL.trim(),
            to,
            subject: safeSubject,
            text,
            html,
        });

        if (
            result.rejected?.length > 0 ||
            result.accepted?.length === 0
        ) {
            console.error("Resend did not accept the email recipient.");

            return {
                success: false,
                error: "Email delivery was not accepted by Resend.",
            };
        }

        console.log("Email accepted by Resend.");

        return {
            success: true,
            messageId: result.messageId,
        };
    } catch (error) {
        // Avoid logging recipient addresses or email content.
        console.error("Email sending failed:", {
            message: error.message,
            name: error.name,
        });

        return {
            success: false,
            error: "Email delivery failed. Please try again later.",
        };
    }
};

// ========================================
// EMPLOYEE PASSWORD SETUP EMAIL
// ========================================

export const sendEmployeePasswordSetupEmail = async ({
    to,
    name,
    setupUrl,
}) => {
    if (
        typeof setupUrl !== "string" ||
        !isSafeSetupUrl(setupUrl)
    ) {
        return {
            success: false,
            error: "Invalid password setup URL.",
        };
    }

    const safeName = escapeHtml(name || "Employee");
    const safeUrl = escapeHtml(setupUrl);

    return sendEmail({
        to,
        subject: "Welcome to WorkFlow - Set Up Your Password",

        text: `
Hello ${name || "Employee"},

Your WorkFlow account has been created by your Admin.

Please use the following link to create your password:

${setupUrl}

This link expires in 30 minutes and can only be used once.

If you did not expect this invitation, please contact your Admin.
        `,

        html: `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8" />
            <meta name="viewport" content="width=device-width, initial-scale=1.0" />
            <title>WorkFlow Account Setup</title>
        </head>

        <body style="
            margin: 0;
            padding: 30px 15px;
            background: #f1f5f9;
            font-family: Arial, sans-serif;
        ">
            <div style="
                max-width: 560px;
                margin: auto;
                padding: 35px;
                background: #ffffff;
                border-radius: 14px;
            ">
                <h1 style="color: #2563eb;">WorkFlow</h1>

                <h2 style="color: #1e293b;">
                    Welcome to WorkFlow!
                </h2>

                <p style="color: #475569;">
                    Hello ${safeName},
                </p>

                <p style="color: #475569; line-height: 1.7;">
                    Your employee account has been created by your Admin.
                    Set your own password to access your WorkFlow workspace.
                </p>

                <div style="text-align: center; margin: 30px 0;">
                    <a
                        href="${safeUrl}"
                        style="
                            display: inline-block;
                            padding: 14px 28px;
                            background: #2563eb;
                            color: #ffffff;
                            text-decoration: none;
                            border-radius: 8px;
                            font-weight: bold;
                        "
                    >
                        Set My Password
                    </a>
                </div>

                <p style="color: #64748b; font-size: 14px;">
                    This secure link expires in 30 minutes and can only
                    be used once.
                </p>

                <p style="color: #64748b; font-size: 14px;">
                    If the button does not work, copy this link into
                    your browser:
                </p>

                <p style="word-break: break-all; font-size: 13px;">
                    <a href="${safeUrl}">${safeUrl}</a>
                </p>

                <hr style="border: none; border-top: 1px solid #e2e8f0;" />

                <p style="color: #94a3b8; font-size: 12px;">
                    If you did not expect this invitation, please contact
                    your Admin.
                </p>
            </div>
        </body>
        </html>
        `,
    });
};

// ========================================
// GENERAL NOTIFICATION EMAIL
// ========================================

export const sendNotificationEmail = async ({
    to,
    name,
    title,
    message,
    link,
}) => {
    return sendEmail({
        to,
        subject: title || "WorkFlow Notification",
        text: `Hello ${name || "User"}, ${message || ""}`,
        html: notificationEmailTemplate({
            name,
            title,
            message,
            link,
        }),
    });
};

// ========================================
// TASK ASSIGNED EMAIL
// ========================================

export const sendTaskAssignedEmail = async (
    employee,
    task,
    project
) => {
    return sendNotificationEmail({
        to: employee.email,
        name: employee.name,
        title: `New Task Assigned: ${task.title}`,
        message: `You have been assigned a new task in ${project?.name || "your project"}.`,
        link: "/employee/tasks",
    });
};

// ========================================
// TASK UPDATE EMAIL
// ========================================

export const sendTaskUpdateEmail = async (
    admin,
    employee,
    task,
    action
) => {
    return sendNotificationEmail({
        to: admin.email,
        name: admin.name,
        title: `Task Update: ${task.title}`,
        message: `${employee.name} has ${action} the task.`,
        link: "/admin/tasks",
    });
};

// ========================================
// DEADLINE REMINDER EMAIL
// ========================================

export const sendDeadlineReminderEmail = async (
    employee,
    task,
    reminderType
) => {
    const messages = {
        "one-day":
            "Your task deadline is approaching. Please complete it before the deadline.",
        due:
            "Your task deadline is today. Please complete your task on time.",
        overdue:
            "Your task is overdue. Please update its progress as soon as possible.",
    };

    const titles = {
        "one-day": "Task Deadline Tomorrow",
        due: "Task Deadline Today",
        overdue: "Task Overdue",
    };

    return sendNotificationEmail({
        to: employee.email,
        name: employee.name,
        title: `${titles[reminderType] || "Task Reminder"}: ${task.title}`,
        message:
            messages[reminderType] ||
            "Please review your task deadline.",
        link: "/employee/tasks",
    });
};

export default sendEmail;
