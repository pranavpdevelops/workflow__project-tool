
import cron from "node-cron";

import Task from "../models/Task.js";
import User from "../models/User.js";
import DeadlineReminder from "../models/DeadlineReminder.js";

import {
    createNotification,
} from "../services/notificationService.js";

import {
    sendDeadlineReminderEmail,
} from "../services/emailService.js";

const TIMEZONE =
    process.env.CRON_TIMEZONE || "Asia/Kolkata";

const LOCK_DURATION = 10 * 60 * 1000;

const getLocalDate = (date) => {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: TIMEZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(date);
};

const reminderMessages = {
    "one-day": {
        title: "Task Deadline Tomorrow",
        message: (task) =>
            `Your task "${task.title}" is due within the next 24 hours. Please complete it on time.`,
        type: "task-deadline",
    },

    due: {
        title: "Task Deadline Reached",
        message: (task) =>
            `Your task "${task.title}" has reached its deadline. Please update its progress.`,
        type: "task-deadline",
    },

    overdue: {
        title: "Task Overdue",
        message: (task) =>
            `Your task "${task.title}" is overdue. Please update its progress as soon as possible.`,
        type: "task-overdue",
    },
};

// Find an existing reminder or safely create one.
const getOrCreateReminder = async (task, reminderType) => {
    let reminder = await DeadlineReminder.findOne({
        task: task._id,
        reminderType,
        deadlineDate: task.dueDate,
    });

    if (reminder) {
        return reminder;
    }

    try {
        reminder = await DeadlineReminder.create({
            task: task._id,
            reminderType,
            deadlineDate: task.dueDate,
            emailStatus: "pending",
            attempts: 0,
            notificationStatus: "pending",
        });

        return reminder;
    } catch (error) {
        if (error.code === 11000) {
            return DeadlineReminder.findOne({
                task: task._id,
                reminderType,
                deadlineDate: task.dueDate,
            });
        }

        throw error;
    }
};

// Create the notification without sending a general email.
const ensureNotificationCreated = async (
    reminder,
    task,
    employee,
    reminderType
) => {
    if (reminder.notificationStatus === "created") {
        return true;
    }

    const now = new Date();

    const claimedReminder = await DeadlineReminder.findOneAndUpdate(
        {
            _id: reminder._id,
            $or: [
                { notificationStatus: "pending" },
                {
                    notificationStatus: "sending",
                    notificationLockUntil: { $lte: now },
                },
            ],
        },
        {
            $set: {
                notificationStatus: "sending",
                notificationLockUntil: new Date(
                    now.getTime() + LOCK_DURATION
                ),
            },
        },
        { new: true }
    );

    if (!claimedReminder) {
        return false;
    }

    try {
        const reminderInfo = reminderMessages[reminderType];

        await createNotification({
            recipient: employee._id,
            type: reminderInfo.type,
            title: reminderInfo.title,
            message: reminderInfo.message(task),
            relatedTask: task._id,
            relatedProject: task.project,
            link: "/employee/tasks",
            sendEmail: false,
        });

        await DeadlineReminder.updateOne(
            { _id: reminder._id },
            {
                $set: {
                    notificationStatus: "created",
                    notificationLockUntil: null,
                },
            }
        );

        return true;
    } catch (error) {
        await DeadlineReminder.updateOne(
            { _id: reminder._id },
            {
                $set: {
                    notificationStatus: "pending",
                    notificationLockUntil: null,
                },
            }
        );

        throw error;
    }
};

// Send or retry the deadline email.
const sendReminderEmail = async (
    reminder,
    task,
    employee,
    reminderType
) => {
    const now = new Date();

    // Claim the email sending operation.
    const claimedReminder = await DeadlineReminder.findOneAndUpdate(
        {
            _id: reminder._id,
            $or: [
                {
                    emailStatus: {
                        $in: ["pending", "failed"],
                    },
                },
                {
                    emailStatus: "sending",
                    emailLockUntil: { $lte: now },
                },
            ],
        },
        {
            $set: {
                emailStatus: "sending",
                emailLockUntil: new Date(
                    now.getTime() + LOCK_DURATION
                ),
                lastError: "",
            },
            $inc: {
                attempts: 1,
            },
        },
        { new: true }
    );

    if (!claimedReminder) {
        return;
    }

    try {
        console.log(
            `Sending ${reminderType} email for task: ${task.title}`
        );

        const result = await sendDeadlineReminderEmail(
            employee,
            task,
            reminderType
        );

        if (result.success) {
            await DeadlineReminder.updateOne(
                { _id: reminder._id },
                {
                    $set: {
                        emailStatus: "sent",
                        sentAt: new Date(),
                        lastError: "",
                        emailLockUntil: null,
                    },
                }
            );

            console.log(
                `Deadline email sent successfully: ${task.title}`
            );
        } else {
            await DeadlineReminder.updateOne(
                { _id: reminder._id },
                {
                    $set: {
                        emailStatus: "failed",
                        lastError:
                            result.error || "Email delivery failed.",
                        emailLockUntil: null,
                    },
                }
            );

            console.error(
                `Deadline email failed: ${task.title}`,
                result.error
            );
        }
    } catch (error) {
        await DeadlineReminder.updateOne(
            { _id: reminder._id },
            {
                $set: {
                    emailStatus: "failed",
                    lastError: error.message,
                    emailLockUntil: null,
                },
            }
        );

        console.error(
            `Deadline email error for ${task.title}:`,
            error.message
        );
    }
};

const sendReminderOnce = async (
    task,
    employee,
    reminderType
) => {
    try {
        const reminder = await getOrCreateReminder(
            task,
            reminderType
        );

        if (!reminder) {
            return;
        }

        // Do not repeat an already successful email.
        if (reminder.emailStatus === "sent") {
            return;
        }

        const notificationCreated =
            await ensureNotificationCreated(
                reminder,
                task,
                employee,
                reminderType
            );

        if (!notificationCreated) {
            return;
        }

        // Refresh the reminder before checking its email state.
        const latestReminder = await DeadlineReminder.findById(
            reminder._id
        );

        if (!latestReminder || latestReminder.emailStatus === "sent") {
            return;
        }

        await sendReminderEmail(
            latestReminder,
            task,
            employee,
            reminderType
        );
    } catch (error) {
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

            if (!employee?.email) {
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

        console.log(
            `Deadline reminder check completed at ${now.toISOString()}`
        );
    } catch (error) {
        console.error(
            "Deadline reminder job failed:",
            error.message
        );
    }
};

export const startDeadlineReminderJob = () => {
    if (process.env.ENABLE_CRON_JOBS === "true") {
        console.log("Deadline reminder scheduler is disabled.");
        return;
    }

    // Run once when backend starts.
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