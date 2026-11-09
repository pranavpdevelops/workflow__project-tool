
import emailTransporter from "../config/email.js";
import { notificationEmailTemplate } from "../utils/emailUtils.js";

const sendEmail = async ({ to, subject, html, text }) => {
    try {
        if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
            console.warn("Email skipped: credentials are missing.");
            return { success: false, skipped: true };
        }

        if (!to) {
            console.warn("Email skipped: recipient address is missing.");
            return { success: false, skipped: true };
        }

        const result = await emailTransporter.sendMail({
            from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
            to,
            subject,
            text,
            html,
        });

        console.log("Email sent:", result.messageId);

        return {
            success: true,
            messageId: result.messageId,
        };
    } catch (error) {
        console.error("Email sending failed:", error.message);

        return {
            success: false,
            error: error.message,
        };
    }
};

// Reusable notification email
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

export const sendTaskAssignedEmail = async (employee, task, project) => {
    return sendNotificationEmail({
        to: employee.email,
        name: employee.name,
        title: `New Task Assigned: ${task.title}`,
        message: `A new task has been assigned to you in ${project?.name || "WorkFlow"}. Please log in to review and accept it.`,
        link: "/employee/tasks",
    });
};

export const sendTaskUpdateEmail = async (
    admin,
    employee,
    task,
    action
) => {
    return sendNotificationEmail({
        to: admin.email,
        name: admin.name,
        title: `Task ${action}: ${task.title}`,
        message: `${employee.name} has ${action} the task ${task.title}. Please log in to view the details.`,
        link: "/admin/tasks",
    });
};

export const sendDeadlineReminderEmail = async (
    employee,
    task,
    reminderType
) => {
    const messages = {
        "one-day": "Your task deadline is approaching. Please complete it before the deadline.",
        due: "Your task deadline is today. Please complete your task on time.",
        overdue: "Your task is overdue. Please update its progress as soon as possible.",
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
        message: messages[reminderType] || "Please review your task deadline.",
        link: "/employee/tasks",
    });
};

export default sendEmail;
