import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Users,
    FolderKanban,
    ClipboardList,
    CheckCircle2,
    Clock3,
    AlertCircle,
    RefreshCw,
    ArrowUpRight,
    CalendarDays,
    Activity,
    Sparkles,
} from "lucide-react";

import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    PieChart,
    Pie,
    Cell,
} from "recharts";

import api from "../../services/api";
import "./AdminDashboard.css";

const COLORS = ["#347df0", "#20b8b1", "#f2a65a", "#ed7185", "#8b7cf6"];

function getArray(response, possibleKeys = []) {
    const payload = response?.data ?? response;

    if (Array.isArray(payload)) return payload;

    if (Array.isArray(payload?.data)) return payload.data;

    for (const key of possibleKeys) {
        if (Array.isArray(payload?.[key])) return payload[key];
        if (Array.isArray(payload?.data?.[key])) return payload.data[key];
    }

    return [];
}

function getStatus(item) {
    return String(item?.status || item?.taskStatus || "pending")
        .toLowerCase()
        .replaceAll("_", " ");
}

function formatDate(value) {
    if (!value) return "Date unavailable";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "Date unavailable";

    return date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
}

function AdminDashboard() {
    const [employees, setEmployees] = useState([]);
    const [projects, setProjects] = useState([]);
    const [tasks, setTasks] = useState([]);
    const [activities, setActivities] = useState([]);

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");

    const fetchDashboardData = useCallback(async (isRefresh = false) => {
        if (isRefresh) {
            setRefreshing(true);
        } else {
            setLoading(true);
        }

        setError("");

        const results = await Promise.allSettled([
            api.get("/employees"),
            api.get("/projects"),
            api.get("/tasks"),
            api.get("/activities"),
        ]);

        const failedRequests = [];

        if (results[0].status === "fulfilled") {
            setEmployees(
                getArray(results[0].value, ["employees", "users"])
            );
        } else {
            failedRequests.push("employees");
        }

        if (results[1].status === "fulfilled") {
            setProjects(getArray(results[1].value, ["projects"]));
        } else {
            failedRequests.push("projects");
        }

        if (results[2].status === "fulfilled") {
            setTasks(getArray(results[2].value, ["tasks"]));
        } else {
            failedRequests.push("tasks");
        }

        if (results[3].status === "fulfilled") {
            setActivities(
                getArray(results[3].value, ["activities", "logs"])
            );
        } else {
            failedRequests.push("activities");
        }

        if (failedRequests.length > 0) {
            setError(
                `Unable to load: ${failedRequests.join(", ")}. Check the backend API routes and permissions.`
            );
        }

        setLoading(false);
        setRefreshing(false);
    }, []);

    useEffect(() => {
        fetchDashboardData();
    }, [fetchDashboardData]);

    const statistics = useMemo(() => {
        const completedTasks = tasks.filter((task) => {
            const status = getStatus(task);
            return ["completed", "done", "closed"].includes(status);
        }).length;

        const inProgressTasks = tasks.filter((task) => {
            const status = getStatus(task);
            return ["in progress", "in-progress", "progress"].includes(status);
        }).length;

        const pendingTasks = tasks.filter((task) => {
            const status = getStatus(task);
            return ["pending", "todo", "to do", "new"].includes(status);
        }).length;

        const overdueTasks = tasks.filter((task) => {
            const dueDate = task.dueDate || task.deadline;
            if (!dueDate) return false;

            const status = getStatus(task);
            const isCompleted = ["completed", "done", "closed"].includes(status);

            return !isCompleted && new Date(dueDate).getTime() < Date.now();
        }).length;

        return {
            employees: employees.length,
            projects: projects.length,
            tasks: tasks.length,
            completedTasks,
            inProgressTasks,
            pendingTasks,
            overdueTasks,
        };
    }, [employees, projects, tasks]);

    const taskChartData = useMemo(
        () => [
            { name: "Completed", value: statistics.completedTasks },
            { name: "In Progress", value: statistics.inProgressTasks },
            { name: "Pending", value: statistics.pendingTasks },
        ],
        [statistics]
    );

    const projectChartData = useMemo(() => {
        const counts = {};

        projects.forEach((project) => {
            const status = getStatus(project);
            const label = status.charAt(0).toUpperCase() + status.slice(1);
            counts[label] = (counts[label] || 0) + 1;
        });

        return Object.entries(counts).map(([name, total]) => ({
            name,
            total,
        }));
    }, [projects]);

    const recentActivities = useMemo(() => {
        return [...activities]
            .sort((a, b) => {
                const dateA = new Date(a.createdAt || a.updatedAt || 0);
                const dateB = new Date(b.createdAt || b.updatedAt || 0);
                return dateB - dateA;
            })
            .slice(0, 5);
    }, [activities]);

    const getActivityTitle = (activity) =>
        activity.description ||
        activity.message ||
        activity.action ||
        "An activity was recorded";

    if (loading) {
        return (
            <div className="ad-loading">
                <div className="ad-spinner" />
                <p>Preparing your dashboard...</p>
            </div>
        );
    }

    return (
        <div className="ad-dashboard">
            {/* Welcome section */}
            <section className="ad-welcome">
                <div>
                    <div className="ad-welcome-label">
                        <Sparkles size={14} />
                        ADMIN OVERVIEW
                    </div>

                    <h2>Welcome back, Admin!</h2>

                    <p>
                        Here's what's happening across your organization today.
                        Manage your team and keep every project moving.
                    </p>
                </div>

                <div className="ad-welcome-actions">
                    <div className="ad-today">
                        <CalendarDays size={16} />
                        {new Date().toLocaleDateString("en-IN", {
                            weekday: "short",
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                        })}
                    </div>

                    <button
                        className="ad-refresh-button"
                        onClick={() => fetchDashboardData(true)}
                        disabled={refreshing}
                    >
                        <RefreshCw
                            size={16}
                            className={refreshing ? "ad-rotating" : ""}
                        />
                        {refreshing ? "Refreshing" : "Refresh"}
                    </button>
                </div>

                <div className="ad-welcome-decoration ad-decoration-one" />
                <div className="ad-welcome-decoration ad-decoration-two" />
            </section>

            {error && (
                <div className="ad-error">
                    <AlertCircle size={18} />
                    <span>{error}</span>
                </div>
            )}

            {/* Statistics */}
            <section className="ad-stat-grid">
                <StatCard
                    title="Total Employees"
                    value={statistics.employees}
                    icon={Users}
                    theme="blue"
                    subtitle="Registered team members"
                />

                <StatCard
                    title="Total Projects"
                    value={statistics.projects}
                    icon={FolderKanban}
                    theme="teal"
                    subtitle="Projects in workspace"
                />

                <StatCard
                    title="Total Tasks"
                    value={statistics.tasks}
                    icon={ClipboardList}
                    theme="purple"
                    subtitle="Tasks across projects"
                />

                <StatCard
                    title="Completed Tasks"
                    value={statistics.completedTasks}
                    icon={CheckCircle2}
                    theme="orange"
                    subtitle="Successfully completed"
                />
            </section>

            {/* Secondary statistics */}
            <section className="ad-secondary-grid">
                <div className="ad-mini-stat">
                    <div className="ad-mini-icon progress">
                        <Activity size={18} />
                    </div>
                    <div>
                        <span>In Progress</span>
                        <strong>{statistics.inProgressTasks}</strong>
                    </div>
                </div>

                <div className="ad-mini-stat">
                    <div className="ad-mini-icon pending">
                        <Clock3 size={18} />
                    </div>
                    <div>
                        <span>Pending Tasks</span>
                        <strong>{statistics.pendingTasks}</strong>
                    </div>
                </div>

                <div className="ad-mini-stat">
                    <div className="ad-mini-icon overdue">
                        <AlertCircle size={18} />
                    </div>
                    <div>
                        <span>Overdue Tasks</span>
                        <strong>{statistics.overdueTasks}</strong>
                    </div>
                </div>
            </section>

            {/* Charts */}
            <section className="ad-chart-grid">
                <div className="ad-panel">
                    <div className="ad-panel-heading">
                        <div>
                            <span className="ad-panel-eyebrow">ANALYTICS</span>
                            <h3>Project Overview</h3>
                        </div>
                        <span className="ad-panel-tag">By status</span>
                    </div>

                    {projectChartData.length > 0 ? (
                        <div className="ad-chart">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart
                                    data={projectChartData}
                                    margin={{ top: 12, right: 10, left: -18, bottom: 5 }}
                                >
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                    <XAxis
                                        dataKey="name"
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fill: "#8794a9", fontSize: 11 }}
                                    />
                                    <YAxis
                                        allowDecimals={false}
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fill: "#8794a9", fontSize: 11 }}
                                    />
                                    <Tooltip />
                                    <Bar
                                        dataKey="total"
                                        name="Projects"
                                        fill="#347df0"
                                        radius={[7, 7, 0, 0]}
                                        maxBarSize={48}
                                    />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    ) : (
                        <EmptyChart message="No project data available yet." />
                    )}
                </div>

                <div className="ad-panel">
                    <div className="ad-panel-heading">
                        <div>
                            <span className="ad-panel-eyebrow">TASK ANALYTICS</span>
                            <h3>Task Distribution</h3>
                        </div>
                        <span className="ad-panel-tag">By status</span>
                    </div>

                    {statistics.tasks > 0 ? (
                        <>
                            <div className="ad-donut-chart">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={taskChartData}
                                            dataKey="value"
                                            nameKey="name"
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={62}
                                            outerRadius={91}
                                            paddingAngle={4}
                                            stroke="none"
                                        >
                                            {taskChartData.map((entry, index) => (
                                                <Cell
                                                    key={entry.name}
                                                    fill={COLORS[index]}
                                                />
                                            ))}
                                        </Pie>
                                        <Tooltip />
                                    </PieChart>
                                </ResponsiveContainer>

                                <div className="ad-donut-center">
                                    <strong>{statistics.tasks}</strong>
                                    <span>Total tasks</span>
                                </div>
                            </div>

                            <div className="ad-chart-legend">
                                {taskChartData.map((item, index) => (
                                    <div className="ad-legend-item" key={item.name}>
                                        <span
                                            className="ad-legend-dot"
                                            style={{ background: COLORS[index] }}
                                        />
                                        <span>{item.name}</span>
                                        <strong>{item.value}</strong>
                                    </div>
                                ))}
                            </div>
                        </>
                    ) : (
                        <EmptyChart message="No task data available yet." />
                    )}
                </div>
            </section>

            {/* Recent activities */}
            <section className="ad-panel ad-activity-panel">
                <div className="ad-panel-heading">
                    <div>
                        <span className="ad-panel-eyebrow">WORKSPACE UPDATES</span>
                        <h3>Recent Activity</h3>
                    </div>

                    <span className="ad-panel-tag">
                        {recentActivities.length} recent
                    </span>
                </div>

                {recentActivities.length > 0 ? (
                    <div className="ad-activity-list">
                        {recentActivities.map((activity, index) => (
                            <div
                                className="ad-activity-item"
                                key={activity._id || activity.id || index}
                            >
                                <div className="ad-activity-icon">
                                    <Activity size={17} />
                                </div>

                                <div className="ad-activity-content">
                                    <strong>{getActivityTitle(activity)}</strong>
                                    <span>
                                        {activity.user?.name ||
                                            activity.employee?.name ||
                                            activity.userName ||
                                            "Workspace activity"}
                                    </span>
                                </div>

                                <time>
                                    {formatDate(activity.createdAt || activity.updatedAt)}
                                </time>
                            </div>
                        ))}
                    </div>
                ) : (
                    <EmptyChart message="No recent activity recorded yet." />
                )}
            </section>

            <div className="ad-dashboard-note">
                <ArrowUpRight size={15} />
                Dashboard figures are loaded from your WorkFlow backend.
            </div>
        </div>
    );
}

function StatCard({ title, value, icon: Icon, theme, subtitle }) {
    return (
        <article className={`ad-stat-card ${theme}`}>
            <div className="ad-stat-top">
                <div className="ad-stat-icon">
                    <Icon size={21} />
                </div>
                <span className="ad-stat-decoration">
                    <ArrowUpRight size={17} />
                </span>
            </div>

            <div className="ad-stat-value">{value}</div>
            <h3>{title}</h3>
            <p>{subtitle}</p>
        </article>
    );
}

function EmptyChart({ message }) {
    return (
        <div className="ad-empty-chart">
            <FolderKanban size={25} />
            <p>{message}</p>
        </div>
    );
}

export default AdminDashboard;