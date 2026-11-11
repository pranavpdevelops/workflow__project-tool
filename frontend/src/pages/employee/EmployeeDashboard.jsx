
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    ClipboardList,
    Clock,
    CheckCircle2,
    AlertCircle,
    ArrowRight,
    CalendarDays,
    FolderKanban,
    Loader2,
} from "lucide-react";

import api from "../../services/api";
import "./EmployeeDashboard.css";

const getArray = (response) => {
    const data = response?.data;

    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.tasks)) return data.tasks;
    if (Array.isArray(data?.data)) return data.data;
    if (Array.isArray(data?.data?.tasks)) return data.data.tasks;

    return [];
};

const formatDate = (value) => {
    if (!value) return "No deadline";

    return new Date(value).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

function EmployeeDashboard() {
    const [tasks, setTasks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchTasks = async () => {
            try {
                const response = await api.get("/employee/tasks/my-tasks");
                setTasks(getArray(response));
            } catch (err) {
                setError(
                    err?.response?.data?.message ||
                    "Unable to load your dashboard information."
                );
            } finally {
                setLoading(false);
            }
        };

        fetchTasks();
    }, []);

    const completed = tasks.filter(
        (task) => task.status === "completed"
    ).length;

    const inProgress = tasks.filter(
        (task) => task.status === "in-progress"
    ).length;

    const pending = tasks.filter(
        (task) => task.status === "todo"
    ).length;

    const upcomingTasks = [...tasks]
        .filter((task) => task.status !== "completed")
        .sort((a, b) => {
            if (!a.dueDate) return 1;
            if (!b.dueDate) return -1;
            return new Date(a.dueDate) - new Date(b.dueDate);
        })
        .slice(0, 5);

    return (
        <div className="employee-dashboard">
            <div className="employee-dashboard-heading">
                <div>
                    <span className="employee-dashboard-eyebrow">
                        EMPLOYEE WORKSPACE
                    </span>
                    <h1>My Dashboard</h1>
                    <p>Here is an overview of your assigned work.</p>
                </div>

                <Link
                    to="/employee/tasks"
                    className="employee-dashboard-view-button"
                >
                    View My Tasks
                    <ArrowRight size={16} />
                </Link>
            </div>

            {error && (
                <div className="employee-dashboard-error">
                    <AlertCircle size={17} />
                    {error}
                </div>
            )}

            <div className="employee-dashboard-welcome">
                <div>
                    <span>YOUR WORKSPACE</span>
                    <h2>Stay focused. Keep moving forward.</h2>
                    <p>
                        Review your assignments, monitor deadlines and keep
                        your work progress up to date.
                    </p>
                </div>

                <div className="employee-dashboard-welcome-icon">
                    <ClipboardList size={42} />
                </div>
            </div>

            <div className="employee-dashboard-stats">
                <StatCard
                    title="Total Tasks"
                    value={tasks.length}
                    icon={<ClipboardList size={21} />}
                    color="blue"
                />

                <StatCard
                    title="In Progress"
                    value={inProgress}
                    icon={<Clock size={21} />}
                    color="orange"
                />

                <StatCard
                    title="Completed"
                    value={completed}
                    icon={<CheckCircle2 size={21} />}
                    color="green"
                />

                <StatCard
                    title="To Do"
                    value={pending}
                    icon={<CalendarDays size={21} />}
                    color="purple"
                />
            </div>

            <section className="employee-dashboard-tasks">
                <div className="employee-dashboard-section-header">
                    <div>
                        <h2>Upcoming Tasks</h2>
                        <p>Your next assigned tasks and deadlines.</p>
                    </div>

                    <Link to="/employee/tasks">
                        View all <ArrowRight size={15} />
                    </Link>
                </div>

                {loading ? (
                    <div className="employee-dashboard-loading">
                        <Loader2 size={27} className="employee-dashboard-spin" />
                        Loading your tasks...
                    </div>
                ) : upcomingTasks.length === 0 ? (
                    <div className="employee-dashboard-empty">
                        <FolderKanban size={28} />
                        <h3>No upcoming tasks</h3>
                        <p>You are all caught up, or no tasks have been assigned yet.</p>
                    </div>
                ) : (
                    <div className="employee-dashboard-task-list">
                        {upcomingTasks.map((task) => (
                            <div
                                className="employee-dashboard-task-row"
                                key={task._id}
                            >
                                <div className="employee-dashboard-task-icon">
                                    <ClipboardList size={18} />
                                </div>

                                <div className="employee-dashboard-task-info">
                                    <strong>{task.title}</strong>
                                    <span>
                                        {typeof task.project === "object"
                                            ? task.project?.name || "Project"
                                            : "Project"}
                                    </span>
                                </div>

                                <div className="employee-dashboard-task-progress">
                                    <div className="employee-dashboard-progress-track">
                                        <div
                                            style={{
                                                width: `${Math.min(
                                                    100,
                                                    Math.max(
                                                        0,
                                                        Number(task.progress) || 0
                                                    )
                                                )}%`,
                                            }}
                                        />
                                    </div>
                                    <span>
                                        {Number(task.progress) || 0}%
                                    </span>
                                </div>

                                <div className="employee-dashboard-task-date">
                                    <CalendarDays size={14} />
                                    {formatDate(task.dueDate)}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
}

function StatCard({ title, value, icon, color }) {
    return (
        <div className={`employee-dashboard-stat employee-stat-${color}`}>
            <div className="employee-dashboard-stat-icon">{icon}</div>
            <div>
                <span>{title}</span>
                <h2>{value}</h2>
            </div>
        </div>
    );
}

export default EmployeeDashboard;
