
import { useEffect, useMemo, useState } from "react";
import {
    Bug,
    Plus,
    Search,
    RefreshCw,
    X,
    AlertCircle,
    Clock,
    CheckCircle2,
    FileText,
    FolderKanban,
    ClipboardList,
    MessageSquare,
} from "lucide-react";

import api from "../../services/api";
import "./BugReports.css";

const getArray = (response, keys = []) => {
    const data = response?.data;

    if (Array.isArray(data)) return data;

    for (const key of keys) {
        if (Array.isArray(data?.[key])) return data[key];
        if (Array.isArray(data?.data?.[key])) return data.data[key];
    }

    return [];
};

const getId = (value) => {
    if (!value) return "";

    return typeof value === "object"
        ? value._id || value.id || ""
        : value;
};

const statusLabels = {
    open: "Open",
    "in-progress": "In Progress",
    resolved: "Resolved",
    closed: "Closed",
};

const severityLabels = {
    low: "Low",
    medium: "Medium",
    high: "High",
    critical: "Critical",
};

const formatDate = (date) => {
    if (!date) return "—";

    return new Date(date).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
};

function BugReports() {
    const [bugReports, setBugReports] = useState([]);
    const [projects, setProjects] = useState([]);
    const [tasks, setTasks] = useState([]);

    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [showForm, setShowForm] = useState(false);

    const [form, setForm] = useState({
        title: "",
        description: "",
        project: "",
        task: "",
        severity: "medium",
        steps: "",
        expected: "",
        actual: "",
    });

    // Fetch employee bug reports and assigned tasks
    const fetchData = async () => {
        setLoading(true);
        setError("");

        try {
            const [bugResponse, taskResponse] = await Promise.all([
                api.get("/bug-reports/my"),
                api.get("/employee/tasks/my-tasks"),
            ]);

            const reports = getArray(bugResponse, [
                "bugReports",
                "reports",
            ]);

            const employeeTasks = getArray(taskResponse, [
                "tasks",
                "myTasks",
            ]);

            setBugReports(reports);
            setTasks(employeeTasks);

            // Build unique projects from assigned tasks
            const projectMap = new Map();

            employeeTasks.forEach((task) => {
                const project = task.project;

                if (
                    project &&
                    typeof project === "object" &&
                    project._id
                ) {
                    projectMap.set(project._id, project);
                }
            });

            setProjects(Array.from(projectMap.values()));
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load bug reports. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    // Get tasks belonging to selected project
    const availableTasks = useMemo(() => {
        if (!form.project) return [];

        return tasks.filter(
            (task) => getId(task.project) === form.project
        );
    }, [tasks, form.project]);

    // Search and status filtering
    const filteredReports = useMemo(() => {
        return bugReports.filter((report) => {
            const searchText = search.toLowerCase();

            const matchesSearch =
                report.title?.toLowerCase().includes(searchText) ||
                report.description?.toLowerCase().includes(searchText) ||
                report.project?.name?.toLowerCase().includes(searchText);

            const matchesStatus =
                statusFilter === "all" ||
                report.status === statusFilter;

            return matchesSearch && matchesStatus;
        });
    }, [bugReports, search, statusFilter]);

    const updateForm = (field, value) => {
        setForm((previous) => ({
            ...previous,
            [field]: value,
        }));
    };

    const handleProjectChange = (projectId) => {
        setForm((previous) => ({
            ...previous,
            project: projectId,
            task: "",
        }));
    };

    // Submit a new bug report
    const handleSubmit = async (event) => {
        event.preventDefault();

        setError("");
        setSuccess("");

        if (!form.project) {
            setError("Please select a project.");
            return;
        }

        if (!form.title.trim() || !form.description.trim()) {
            setError("Please enter the bug title and description.");
            return;
        }

        const payload = {
            title: form.title.trim(),
            description: form.description.trim(),
            project: form.project,
            severity: form.severity,
            steps: form.steps.trim(),
            expected: form.expected.trim(),
            actual: form.actual.trim(),
        };

        if (form.task) {
            payload.task = form.task;
        }

        setSubmitting(true);

        try {
            // Correct backend route
            await api.post("/bug-reports", payload);

            setSuccess("Bug report submitted successfully.");

            setForm({
                title: "",
                description: "",
                project: "",
                task: "",
                severity: "medium",
                steps: "",
                expected: "",
                actual: "",
            });

            setShowForm(false);

            await fetchData();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to submit the bug report. Please try again."
            );
        } finally {
            setSubmitting(false);
        }
    };

    const getStatusIcon = (status) => {
        if (status === "resolved" || status === "closed") {
            return <CheckCircle2 size={15} />;
        }

        if (status === "in-progress") {
            return <Clock size={15} />;
        }

        return <AlertCircle size={15} />;
    };

    return (
        <div className="employee-bugs-page">

            {/* Page Header */}
            <div className="employee-bugs-header">
                <div>
                    <span className="employee-bugs-eyebrow">
                        EMPLOYEE WORKSPACE
                    </span>

                    <h1>Bug Reports</h1>

                    <p>
                        Report project issues and track their progress.
                    </p>
                </div>

                <div className="employee-bugs-header-actions">
                    <button
                        type="button"
                        className="employee-bugs-refresh"
                        onClick={fetchData}
                        disabled={loading}
                        aria-label="Refresh bug reports"
                    >
                        <RefreshCw
                            size={17}
                            className={loading ? "bugs-spinning" : ""}
                        />
                    </button>

                    <button
                        type="button"
                        className="employee-bugs-create"
                        onClick={() => {
                            setError("");
                            setSuccess("");
                            setShowForm(true);
                        }}
                    >
                        <Plus size={18} />
                        Report a Bug
                    </button>
                </div>
            </div>

            {/* Alerts */}
            {error && (
                <div className="employee-bugs-alert error">
                    <AlertCircle size={17} />
                    <span>{error}</span>

                    <button
                        type="button"
                        onClick={() => setError("")}
                        aria-label="Dismiss error"
                    >
                        <X size={16} />
                    </button>
                </div>
            )}

            {success && (
                <div className="employee-bugs-alert success">
                    <CheckCircle2 size={17} />
                    <span>{success}</span>

                    <button
                        type="button"
                        onClick={() => setSuccess("")}
                        aria-label="Dismiss success"
                    >
                        <X size={16} />
                    </button>
                </div>
            )}

            {/* Statistics */}
            <div className="employee-bugs-stats">
                <div className="employee-bugs-stat-card">
                    <div className="employee-bugs-stat-icon blue">
                        <Bug size={21} />
                    </div>

                    <div>
                        <span>Total Reports</span>
                        <strong>{bugReports.length}</strong>
                    </div>
                </div>

                <div className="employee-bugs-stat-card">
                    <div className="employee-bugs-stat-icon orange">
                        <AlertCircle size={21} />
                    </div>

                    <div>
                        <span>Open</span>
                        <strong>
                            {
                                bugReports.filter(
                                    (bug) => bug.status === "open"
                                ).length
                            }
                        </strong>
                    </div>
                </div>

                <div className="employee-bugs-stat-card">
                    <div className="employee-bugs-stat-icon purple">
                        <Clock size={21} />
                    </div>

                    <div>
                        <span>In Progress</span>
                        <strong>
                            {
                                bugReports.filter(
                                    (bug) => bug.status === "in-progress"
                                ).length
                            }
                        </strong>
                    </div>
                </div>

                <div className="employee-bugs-stat-card">
                    <div className="employee-bugs-stat-icon green">
                        <CheckCircle2 size={21} />
                    </div>

                    <div>
                        <span>Resolved</span>
                        <strong>
                            {
                                bugReports.filter(
                                    (bug) =>
                                        bug.status === "resolved" ||
                                        bug.status === "closed"
                                ).length
                            }
                        </strong>
                    </div>
                </div>
            </div>

            {/* Bug Report List */}
            <div className="employee-bugs-list-card">
                <div className="employee-bugs-list-header">
                    <div>
                        <h2>My Bug Reports</h2>
                        <p>View the issues you have submitted.</p>
                    </div>

                    <div className="employee-bugs-filters">
                        <div className="employee-bugs-search">
                            <Search size={17} />

                            <input
                                type="text"
                                placeholder="Search reports..."
                                value={search}
                                onChange={(event) =>
                                    setSearch(event.target.value)
                                }
                            />
                        </div>

                        <select
                            value={statusFilter}
                            onChange={(event) =>
                                setStatusFilter(event.target.value)
                            }
                            aria-label="Filter by status"
                        >
                            <option value="all">All Status</option>
                            <option value="open">Open</option>
                            <option value="in-progress">
                                In Progress
                            </option>
                            <option value="resolved">Resolved</option>
                            <option value="closed">Closed</option>
                        </select>
                    </div>
                </div>

                {loading ? (
                    <div className="employee-bugs-empty">
                        <RefreshCw
                            size={25}
                            className="bugs-spinning"
                        />
                        <p>Loading your bug reports...</p>
                    </div>
                ) : filteredReports.length === 0 ? (
                    <div className="employee-bugs-empty">
                        <div className="employee-bugs-empty-icon">
                            <Bug size={28} />
                        </div>

                        <h3>No bug reports found</h3>

                        <p>
                            {bugReports.length === 0
                                ? "You haven't submitted any bug reports yet."
                                : "Try changing your search or status filter."}
                        </p>
                    </div>
                ) : (
                    <div className="employee-bugs-report-list">
                        {filteredReports.map((report) => (
                            <article
                                className="employee-bugs-report"
                                key={report._id}
                            >
                                <div className="employee-bugs-report-main">
                                    <div className="employee-bugs-report-icon">
                                        <Bug size={20} />
                                    </div>

                                    <div className="employee-bugs-report-content">
                                        <div className="employee-bugs-report-title-row">
                                            <h3>{report.title}</h3>

                                            <span
                                                className={`employee-bugs-severity severity-${report.severity}`}
                                            >
                                                {severityLabels[report.severity] ||
                                                    report.severity}
                                            </span>
                                        </div>

                                        <p className="employee-bugs-description">
                                            {report.description}
                                        </p>

                                        <div className="employee-bugs-meta">
                                            <span>
                                                <FolderKanban size={14} />
                                                {report.project?.name || "Project"}
                                            </span>

                                            {report.task && (
                                                <span>
                                                    <ClipboardList size={14} />
                                                    {report.task.title ||
                                                        "Related task"}
                                                </span>
                                            )}

                                            <span>
                                                <Clock size={14} />
                                                {formatDate(report.createdAt)}
                                            </span>
                                        </div>
                                    </div>

                                    <div
                                        className={`employee-bugs-status status-${report.status}`}
                                    >
                                        {getStatusIcon(report.status)}

                                        {statusLabels[report.status] ||
                                            report.status}
                                    </div>
                                </div>

                                {/* Admin Notes and Updates */}
                                {(report.adminNotes ||
                                    report.employeeUpdates?.length > 0) && (
                                        <div className="employee-bugs-updates">
                                            {report.adminNotes && (
                                                <div className="employee-bugs-admin-note">
                                                    <div className="employee-bugs-update-heading">
                                                        <MessageSquare size={15} />
                                                        Admin Notes
                                                    </div>

                                                    <p>{report.adminNotes}</p>
                                                </div>
                                            )}

                                            {report.employeeUpdates?.length > 0 && (
                                                <div className="employee-bugs-employee-updates">
                                                    <div className="employee-bugs-update-heading">
                                                        <FileText size={15} />
                                                        Updates
                                                    </div>

                                                    {report.employeeUpdates.map(
                                                        (update, index) => (
                                                            <div
                                                                className="employee-bugs-update-item"
                                                                key={update._id || index}
                                                            >
                                                                <p>
                                                                    {update.message}
                                                                </p>

                                                                <span>
                                                                    {formatDate(
                                                                        update.createdAt
                                                                    )}
                                                                </span>
                                                            </div>
                                                        )
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    )}
                            </article>
                        ))}
                    </div>
                )}
            </div>

            {/* Create Bug Report Modal */}
            {showForm && (
                <div
                    className="employee-bugs-modal-overlay"
                    onMouseDown={(event) => {
                        if (
                            event.target === event.currentTarget &&
                            !submitting
                        ) {
                            setShowForm(false);
                        }
                    }}
                >
                    <div
                        className="employee-bugs-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="employee-bugs-modal-title"
                        data-lenis-prevent
                    >
                        <div className="employee-bugs-modal-header">
                            <div>
                                <span>NEW ISSUE</span>

                                <h2 id="employee-bugs-modal-title">
                                    Report a Bug
                                </h2>

                                <p>
                                    Provide details so the Admin can investigate.
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={() => setShowForm(false)}
                                disabled={submitting}
                                aria-label="Close form"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <form
                            className="employee-bugs-form"
                            onSubmit={handleSubmit}
                        >
                            <div className="employee-bugs-form-scroll">

                                <div className="employee-bugs-form-field">
                                    <label htmlFor="bug-title">
                                        Bug Title <span>*</span>
                                    </label>

                                    <input
                                        id="bug-title"
                                        type="text"
                                        maxLength={150}
                                        placeholder="Enter a short bug title"
                                        value={form.title}
                                        onChange={(event) =>
                                            updateForm(
                                                "title",
                                                event.target.value
                                            )
                                        }
                                        required
                                    />
                                </div>

                                <div className="employee-bugs-form-grid">
                                    <div className="employee-bugs-form-field">
                                        <label htmlFor="bug-project">
                                            Project <span>*</span>
                                        </label>

                                        <select
                                            id="bug-project"
                                            value={form.project}
                                            onChange={(event) =>
                                                handleProjectChange(
                                                    event.target.value
                                                )
                                            }
                                            required
                                        >
                                            <option value="">
                                                Select project
                                            </option>

                                            {projects.map((project) => (
                                                <option
                                                    key={project._id}
                                                    value={project._id}
                                                >
                                                    {project.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="employee-bugs-form-field">
                                        <label htmlFor="bug-task">
                                            Related Task
                                        </label>

                                        <select
                                            id="bug-task"
                                            value={form.task}
                                            onChange={(event) =>
                                                updateForm(
                                                    "task",
                                                    event.target.value
                                                )
                                            }
                                            disabled={!form.project}
                                        >
                                            <option value="">
                                                No specific task
                                            </option>

                                            {availableTasks.map((task) => (
                                                <option
                                                    key={task._id}
                                                    value={task._id}
                                                >
                                                    {task.title}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                <div className="employee-bugs-form-field">
                                    <label htmlFor="bug-severity">
                                        Severity
                                    </label>

                                    <select
                                        id="bug-severity"
                                        value={form.severity}
                                        onChange={(event) =>
                                            updateForm(
                                                "severity",
                                                event.target.value
                                            )
                                        }
                                    >
                                        <option value="low">Low</option>
                                        <option value="medium">Medium</option>
                                        <option value="high">High</option>
                                        <option value="critical">Critical</option>
                                    </select>
                                </div>

                                <div className="employee-bugs-form-field">
                                    <label htmlFor="bug-description">
                                        Bug Description <span>*</span>
                                    </label>

                                    <textarea
                                        id="bug-description"
                                        rows={4}
                                        placeholder="Explain what went wrong..."
                                        value={form.description}
                                        onChange={(event) =>
                                            updateForm(
                                                "description",
                                                event.target.value
                                            )
                                        }
                                        required
                                    />
                                </div>

                                <div className="employee-bugs-form-field">
                                    <label htmlFor="bug-steps">
                                        Steps to Reproduce
                                    </label>

                                    <textarea
                                        id="bug-steps"
                                        rows={3}
                                        placeholder="Describe the steps to reproduce the issue..."
                                        value={form.steps}
                                        onChange={(event) =>
                                            updateForm(
                                                "steps",
                                                event.target.value
                                            )
                                        }
                                    />
                                </div>

                                <div className="employee-bugs-form-field">
                                    <label htmlFor="bug-expected">
                                        Expected Result
                                    </label>

                                    <textarea
                                        id="bug-expected"
                                        rows={2}
                                        placeholder="What should have happened?"
                                        value={form.expected}
                                        onChange={(event) =>
                                            updateForm(
                                                "expected",
                                                event.target.value
                                            )
                                        }
                                    />
                                </div>

                                <div className="employee-bugs-form-field">
                                    <label htmlFor="bug-actual">
                                        Actual Result
                                    </label>

                                    <textarea
                                        id="bug-actual"
                                        rows={2}
                                        placeholder="What actually happened?"
                                        value={form.actual}
                                        onChange={(event) =>
                                            updateForm(
                                                "actual",
                                                event.target.value
                                            )
                                        }
                                    />
                                </div>

                                {projects.length === 0 && (
                                    <div className="employee-bugs-no-projects">
                                        <AlertCircle size={17} />

                                        <span>
                                            No assigned project was found.
                                            You need to be assigned to a project
                                            with at least one task before
                                            submitting a report.
                                        </span>
                                    </div>
                                )}
                            </div>

                            <div className="employee-bugs-form-footer">
                                <button
                                    type="button"
                                    className="employee-bugs-cancel"
                                    onClick={() => setShowForm(false)}
                                    disabled={submitting}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    className="employee-bugs-submit"
                                    disabled={
                                        submitting ||
                                        projects.length === 0
                                    }
                                >
                                    {submitting ? (
                                        <>
                                            <RefreshCw
                                                size={16}
                                                className="bugs-spinning"
                                            />
                                            Submitting...
                                        </>
                                    ) : (
                                        <>
                                            <Plus size={17} />
                                            Submit Report
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

export default BugReports;
