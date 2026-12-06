
import { useEffect, useState } from "react";
import {
    Search,
    ClipboardList,
    CalendarDays,
    CheckCircle2,
    XCircle,
    Clock,
    RefreshCw,
    AlertCircle,
    Send,
    X,
    FolderKanban,
} from "lucide-react";

import api from "../../services/api";
import Alert from "../../components/common/Alert";
import "./EmployeeTasks.css";

const ALLOWED_STATUSES = [
    "in-progress",
    "in-review",
    "completed",
    "blocked",
];

const getArray = (response) => {
    if (Array.isArray(response?.data?.tasks)) return response.data.tasks;
    if (Array.isArray(response?.data?.data?.tasks)) return response.data.data.tasks;
    if (Array.isArray(response?.data)) return response.data;
    return [];
};

const getEditableStatus = (status) => {
    return ALLOWED_STATUSES.includes(status)
        ? status
        : "in-progress";
};

const formatDate = (date) => {
    if (!date) return "No due date";

    return new Date(date).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
};

const statusLabel = (status) => {
    const labels = {
        todo: "To Do",
        "in-progress": "In Progress",
        "in-review": "In Review",
        completed: "Completed",
        blocked: "Blocked",
    };

    return labels[status] || status || "Not specified";
};

function MyTasks() {
    const [tasks, setTasks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState("");
    const [search, setSearch] = useState("");
    const [filter, setFilter] = useState("all");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [rejectTaskId, setRejectTaskId] = useState(null);
    const [rejectionReason, setRejectionReason] = useState("");

    const [progressValues, setProgressValues] = useState({});

    // Center popup alert
    const [alertConfig, setAlertConfig] = useState(null);

    const closeAlert = () => setAlertConfig(null);

    const showAlert = (type, title, message) => {
        setAlertConfig({
            type,
            title,
            message,
        });
    };

    const fetchTasks = async () => {
        try {
            setError("");

            const response = await api.get(
                "/employee/tasks/my-tasks"
            );

            const taskList = getArray(response);
            setTasks(taskList);

            const initialProgress = {};

            taskList.forEach((task) => {
                initialProgress[task._id] = {
                    progress: task.progress ?? 0,
                    status: getEditableStatus(task.status),
                };
            });

            setProgressValues(initialProgress);
        } catch (err) {
            console.error("Employee tasks error:", err);

            setError(
                err.response?.data?.message ||
                "Unable to load your tasks. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchTasks();
    }, []);

    const handleAccept = async (taskId) => {
        try {
            setActionLoading(taskId);
            setError("");
            setSuccess("");

            const response = await api.patch(
                `/employee/tasks/${taskId}/accept`
            );

            await fetchTasks();

            showAlert(
                "success",
                "Task Accepted",
                response.data?.message ||
                "Task accepted successfully."
            );
        } catch (err) {
            showAlert(
                "error",
                "Unable to Accept Task",
                err.response?.data?.message ||
                "Unable to accept this task."
            );
        } finally {
            setActionLoading("");
        }
    };

    const handleReject = async (taskId) => {
        if (!rejectionReason.trim()) {
            showAlert(
                "warning",
                "Reason Required",
                "Please enter a reason for rejecting this task."
            );
            return;
        }

        try {
            setActionLoading(taskId);
            setError("");
            setSuccess("");

            const response = await api.patch(
                `/employee/tasks/${taskId}/reject`,
                {
                    rejectionReason: rejectionReason.trim(),
                }
            );

            setRejectTaskId(null);
            setRejectionReason("");

            await fetchTasks();

            showAlert(
                "success",
                "Task Rejected",
                response.data?.message ||
                "Task rejected successfully."
            );
        } catch (err) {
            showAlert(
                "error",
                "Rejection Failed",
                err.response?.data?.message ||
                "Unable to reject this task."
            );
        } finally {
            setActionLoading("");
        }
    };

    const handleProgressChange = (taskId, field, value) => {
        setProgressValues((previous) => ({
            ...previous,
            [taskId]: {
                ...previous[taskId],
                [field]: value,
            },
        }));
    };

    const handleProgressUpdate = async (task) => {
        const values = progressValues[task._id];

        if (!values) return;

        let progress = Number(values.progress);
        let status = values.status;

        if (
            !Number.isFinite(progress) ||
            progress < 0 ||
            progress > 100
        ) {
            showAlert(
                "warning",
                "Invalid Progress",
                "Progress must be between 0 and 100."
            );
            return;
        }

        // Ensure the backend receives an allowed status.
        if (!ALLOWED_STATUSES.includes(status)) {
            status = "in-progress";
        }

        // Automatically complete a task at 100%.
        if (progress === 100) {
            status = "completed";
        }

        // Completed tasks must always have 100% progress.
        if (status === "completed") {
            progress = 100;
        }

        try {
            setActionLoading(task._id);
            setError("");
            setSuccess("");

            const response = await api.patch(
                `/employee/tasks/${task._id}/progress`,
                {
                    status,
                    progress,
                }
            );

            await fetchTasks();

            showAlert(
                "success",
                "Progress Updated",
                response.data?.message ||
                "Task progress updated successfully."
            );
        } catch (err) {
            console.error(
                "Task progress update error:",
                err.response?.data || err
            );

            showAlert(
                "error",
                "Update Failed",
                err.response?.data?.message ||
                "Unable to update task progress."
            );
        } finally {
            setActionLoading("");
        }
    };

    const filteredTasks = tasks.filter((task) => {
        const searchText = search.toLowerCase();

        const matchesSearch =
            task.title?.toLowerCase().includes(searchText) ||
            task.description?.toLowerCase().includes(searchText) ||
            task.project?.name?.toLowerCase().includes(searchText);

        const matchesFilter =
            filter === "all" ||
            (filter === "pending" &&
                task.acceptanceStatus === "pending") ||
            (filter === "accepted" &&
                task.acceptanceStatus === "accepted") ||
            (filter === "rejected" &&
                task.acceptanceStatus === "rejected") ||
            (filter === "completed" &&
                task.status === "completed");

        return matchesSearch && matchesFilter;
    });

    const acceptedCount = tasks.filter(
        (task) => task.acceptanceStatus === "accepted"
    ).length;

    const pendingCount = tasks.filter(
        (task) => task.acceptanceStatus === "pending"
    ).length;

    const completedCount = tasks.filter(
        (task) => task.status === "completed"
    ).length;

    return (
        <div className="employee-tasks-page">

            {/* Center Alert Popup */}
            <Alert
                show={Boolean(alertConfig)}
                type={alertConfig?.type}
                title={alertConfig?.title}
                message={alertConfig?.message}
                onClose={closeAlert}
            />

            <div className="employee-tasks-header">
                <div>
                    <span className="employee-tasks-eyebrow">
                        EMPLOYEE WORKSPACE
                    </span>

                    <h1>My Tasks</h1>

                    <p>
                        View your assignments, respond to tasks and update
                        your work progress.
                    </p>
                </div>

                <button
                    className="employee-refresh-button"
                    onClick={fetchTasks}
                    disabled={loading}
                >
                    <RefreshCw size={17} />
                    Refresh
                </button>
            </div>

            {error && (
                <div className="employee-message employee-message-error">
                    <AlertCircle size={18} />
                    {error}

                    <button onClick={() => setError("")}>
                        <X size={16} />
                    </button>
                </div>
            )}

            {success && (
                <div className="employee-message employee-message-success">
                    <CheckCircle2 size={18} />
                    {success}

                    <button onClick={() => setSuccess("")}>
                        <X size={16} />
                    </button>
                </div>
            )}

            <div className="employee-task-stats">
                <div className="employee-task-stat">
                    <div className="employee-task-stat-icon blue">
                        <ClipboardList size={21} />
                    </div>
                    <div>
                        <span>Total Tasks</span>
                        <h3>{tasks.length}</h3>
                    </div>
                </div>

                <div className="employee-task-stat">
                    <div className="employee-task-stat-icon orange">
                        <Clock size={21} />
                    </div>
                    <div>
                        <span>Awaiting Response</span>
                        <h3>{pendingCount}</h3>
                    </div>
                </div>

                <div className="employee-task-stat">
                    <div className="employee-task-stat-icon teal">
                        <CheckCircle2 size={21} />
                    </div>
                    <div>
                        <span>Accepted</span>
                        <h3>{acceptedCount}</h3>
                    </div>
                </div>

                <div className="employee-task-stat">
                    <div className="employee-task-stat-icon purple">
                        <ClipboardList size={21} />
                    </div>
                    <div>
                        <span>Completed</span>
                        <h3>{completedCount}</h3>
                    </div>
                </div>
            </div>

            <div className="employee-task-toolbar">
                <div className="employee-task-search">
                    <Search size={18} />

                    <input
                        type="text"
                        placeholder="Search tasks or projects..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>

                <select
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                >
                    <option value="all">All Tasks</option>
                    <option value="pending">Awaiting Response</option>
                    <option value="accepted">Accepted</option>
                    <option value="rejected">Rejected</option>
                    <option value="completed">Completed</option>
                </select>
            </div>

            {loading ? (
                <div className="employee-task-empty">
                    <RefreshCw
                        className="employee-loading-icon"
                        size={30}
                    />
                    <p>Loading your tasks...</p>
                </div>
            ) : filteredTasks.length === 0 ? (
                <div className="employee-task-empty">
                    <ClipboardList size={42} />
                    <h3>No tasks found</h3>
                    <p>
                        Your assigned tasks will appear here when they are
                        available.
                    </p>
                </div>
            ) : (
                <div className="employee-task-list">
                    {filteredTasks.map((task) => {
                        const isPending =
                            task.acceptanceStatus === "pending";

                        const isAccepted =
                            task.acceptanceStatus === "accepted";

                        const isRejected =
                            task.acceptanceStatus === "rejected";

                        const values = progressValues[task._id] || {
                            progress: task.progress ?? 0,
                            status: getEditableStatus(task.status),
                        };

                        const isBusy = actionLoading === task._id;

                        return (
                            <article
                                className="employee-task-card"
                                key={task._id}
                            >
                                <div className="employee-task-card-top">
                                    <div className="employee-task-card-title">
                                        <span className="employee-task-label">
                                            {task.project?.projectCode ||
                                                "ASSIGNED TASK"}
                                        </span>

                                        <h3>{task.title}</h3>

                                        <p>{task.description}</p>
                                    </div>

                                    <span
                                        className={`employee-acceptance-badge ${task.acceptanceStatus}`}
                                    >
                                        {task.acceptanceStatus || "pending"}
                                    </span>
                                </div>

                                <div className="employee-task-meta">
                                    <span>
                                        <FolderKanban size={16} />
                                        {task.project?.name || "No project"}
                                    </span>

                                    <span>
                                        <CalendarDays size={16} />
                                        Due: {formatDate(task.dueDate)}
                                    </span>

                                    <span
                                        className={`employee-priority ${task.priority}`}
                                    >
                                        {task.priority || "Normal"} Priority
                                    </span>
                                </div>

                                <div className="employee-task-status-row">
                                    <span>
                                        Task status:{" "}
                                        <strong>
                                            {statusLabel(task.status)}
                                        </strong>
                                    </span>

                                    <span>
                                        {task.progress ?? 0}% complete
                                    </span>
                                </div>

                                <div className="employee-task-progress-track">
                                    <div
                                        className="employee-task-progress-fill"
                                        style={{
                                            width: `${Math.min(
                                                Math.max(
                                                    task.progress ?? 0,
                                                    0
                                                ),
                                                100
                                            )}%`,
                                        }}
                                    />
                                </div>

                                {isPending && (
                                    <div className="employee-task-actions">
                                        <button
                                            className="employee-accept-button"
                                            onClick={() =>
                                                handleAccept(task._id)
                                            }
                                            disabled={isBusy}
                                        >
                                            <CheckCircle2 size={17} />
                                            {isBusy
                                                ? "Please wait..."
                                                : "Accept Task"}
                                        </button>

                                        <button
                                            className="employee-reject-button"
                                            onClick={() => {
                                                setRejectTaskId(task._id);
                                                setRejectionReason("");
                                            }}
                                            disabled={isBusy}
                                        >
                                            <XCircle size={17} />
                                            Reject Task
                                        </button>
                                    </div>
                                )}

                                {isRejected && (
                                    <div className="employee-rejection-info">
                                        <AlertCircle size={17} />
                                        <span>
                                            Rejection reason:{" "}
                                            {task.rejectionReason ||
                                                "No reason provided"}
                                        </span>
                                    </div>
                                )}

                                {isAccepted && (
                                    <div className="employee-progress-editor">
                                        <div className="employee-progress-heading">
                                            <h4>Update Your Progress</h4>
                                            <span>Task accepted</span>
                                        </div>

                                        <div className="employee-progress-fields">
                                            <label>
                                                Progress (%)
                                                <input
                                                    type="number"
                                                    min="0"
                                                    max="100"
                                                    value={values.progress}
                                                    onChange={(e) =>
                                                        handleProgressChange(
                                                            task._id,
                                                            "progress",
                                                            e.target.value
                                                        )
                                                    }
                                                />
                                            </label>

                                            <label>
                                                Task Status
                                                <select
                                                    value={values.status}
                                                    onChange={(e) =>
                                                        handleProgressChange(
                                                            task._id,
                                                            "status",
                                                            e.target.value
                                                        )
                                                    }
                                                >
                                                    <option value="in-progress">
                                                        In Progress
                                                    </option>

                                                    <option value="in-review">
                                                        In Review
                                                    </option>

                                                    <option value="blocked">
                                                        Blocked
                                                    </option>

                                                    <option value="completed">
                                                        Completed
                                                    </option>
                                                </select>
                                            </label>
                                        </div>

                                        <button
                                            className="employee-update-progress-button"
                                            onClick={() =>
                                                handleProgressUpdate(task)
                                            }
                                            disabled={isBusy}
                                        >
                                            <Send size={16} />

                                            {isBusy
                                                ? "Updating..."
                                                : "Save Progress"}
                                        </button>
                                    </div>
                                )}
                            </article>
                        );
                    })}
                </div>
            )}

            {rejectTaskId && (
                <div
                    className="employee-reject-overlay"
                    onMouseDown={(e) => {
                        if (e.target === e.currentTarget) {
                            setRejectTaskId(null);
                        }
                    }}
                >
                    <div className="employee-reject-modal">
                        <div className="employee-reject-modal-header">
                            <div>
                                <h3>Reject Assigned Task</h3>
                                <p>
                                    Please explain why you cannot accept
                                    this task.
                                </p>
                            </div>

                            <button
                                onClick={() => setRejectTaskId(null)}
                                aria-label="Close"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <label>
                            Rejection Reason

                            <textarea
                                value={rejectionReason}
                                onChange={(e) =>
                                    setRejectionReason(e.target.value)
                                }
                                maxLength={500}
                                placeholder="Enter your reason..."
                                rows={5}
                            />
                        </label>

                        <span className="employee-reject-character-count">
                            {rejectionReason.length}/500 characters
                        </span>

                        <div className="employee-reject-modal-actions">
                            <button
                                className="employee-cancel-button"
                                onClick={() => setRejectTaskId(null)}
                                disabled={Boolean(actionLoading)}
                            >
                                Cancel
                            </button>

                            <button
                                className="employee-confirm-reject-button"
                                onClick={() =>
                                    handleReject(rejectTaskId)
                                }
                                disabled={Boolean(actionLoading)}
                            >
                                {actionLoading
                                    ? "Submitting..."
                                    : "Confirm Rejection"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default MyTasks;
