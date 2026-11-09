
import cron from "node-cron";

import Task from "../models/Task.js";
import User from "../models/User.js";
import DeadlineReminder from "../models/DeadlineReminder.js";

import {
    createNotification,
} from "../services/notificationService.js";

const TIMEZONE =
    process.env.CRON_TIMEZONE || "Asia/Kolkata";

const getLocalDate = (date) => {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: TIMEZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(date);
};

const sendReminderOnce = async (task, employee, reminderType) => {
    try {
        const alreadySent = await DeadlineReminder.findOne({
            task: task._id,
            reminderType,
            deadlineDate: task.dueDate,
        });

        if (alreadySent) {
            return;
        }

        const reminderMessages = {
            "one-day": {
                title: "Task Deadline Tomorrow",
                message: `Your task "${task.title}" is due within the next 24 hours. Please complete it on time.`,
                type: "task-deadline",
            },
            due: {
                title: "Task Deadline Reached",
                message: `Your task "${task.title}" has reached its deadline. Please update its progress.`,
                type: "task-deadline",
            },
            overdue: {
                title: "Task Overdue",
                message: `Your task "${task.title}" is overdue. Please update its progress as soon as possible.`,
                type: "task-overdue",
            },
        };

        const reminder = reminderMessages[reminderType];

        if (!reminder) {
            return;
        }

        // Create the persistent notification and attempt its email.
        await createNotification({
            recipient: employee._id,
            type: reminder.type,
            title: reminder.title,
            message: reminder.message,
            relatedTask: task._id,
            relatedProject: task.project,
            link: `/employee/tasks/${task._id}`,
        });

        // Save reminder log only after notification creation succeeds.
        await DeadlineReminder.create({
            task: task._id,
            reminderType,
            deadlineDate: task.dueDate,
            sentAt: new Date(),
        });

        console.log(
            `${reminderType} reminder created for task: ${task.title}`
        );
    } catch (error) {
        // Duplicate-key errors mean another scheduler run already saved it.
        if (error.code === 11000) {
            return;
        }

        console.error(
            `Reminder failed for task ${task._id}:`,
            error.message
        );
    }
};

export const runDeadlineReminderCheck = async () => {
    try {
        const now = new Date();
        const next24Hours = new Date(
            now.getTime() + 24 * 60 * 60 * 1000
        );

        const tasks = await Task.find({
            dueDate: { $exists: true, $ne: null },
            status: { $ne: "completed" },
            assignedTo: { $ne: null },
        }).select(
            "_id title dueDate status assignedTo assignedBy project"
        );

        for (const task of tasks) {
            if (!task.assignedTo || !task.dueDate) {
                continue;
            }

            const employee = await User.findOne({
                _id: task.assignedTo,
                role: "employee",
                isActive: true,
            }).select("_id name email");

            if (!employee) {
                continue;
            }

            const dueDate = new Date(task.dueDate);

            const dueLocalDate = getLocalDate(dueDate);
            const todayLocalDate = getLocalDate(now);

            // Deadline is within the next 24 hours.
            if (dueDate > now && dueDate <= next24Hours) {
                await sendReminderOnce(
                    task,
                    employee,
                    "one-day"
                );

                continue;
            }

            // Deadline has passed today.
            if (
                dueDate <= now &&
                dueLocalDate === todayLocalDate
            ) {
                await sendReminderOnce(
                    task,
                    employee,
                    "due"
                );

                continue;
            }

            // Deadline belongs to an earlier local calendar day.
            if (dueLocalDate < todayLocalDate) {
                await sendReminderOnce(
                    task,
                    employee,
                    "overdue"
                );
            }
        }

        console.log("Deadline reminder check completed.");
    } catch (error) {
        console.error(
            "Deadline reminder job failed:",
            error.message
        );
    }
};

export const startDeadlineReminderJob = () => {
    if (process.env.ENABLE_CRON_JOBS === "false") {
        console.log("Deadline reminder scheduler is disabled.");
        return;
    }

    // Check once when the backend starts.
    runDeadlineReminderCheck();

    // Run every hour.
    cron.schedule(
        "0 * * * *",
        () => {
            runDeadlineReminderCheck();
        },
        {
            timezone: TIMEZONE,
        }
    );

    console.log(
        `Deadline reminder scheduler started (${TIMEZONE}).`
    );
};
