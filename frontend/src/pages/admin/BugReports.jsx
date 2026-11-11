
import { useCallback, useEffect, useMemo, useState } from "react";

import {
    AlertCircle,
    Bug,
    CheckCircle,
    Clock,
    Search,
    RefreshCw,
    User,
    FolderKanban,
    CalendarDays,
    Save,
    X,
    ClipboardList,
    FileText,
    MessageSquare,
    UserCheck,
    ShieldAlert,
    ChevronRight,
} from "lucide-react";

import api from "../../services/api";
import "./BugReports.css";

const getArray = (response, keys = []) => {
    const data = response?.data;

    if (Array.isArray(data)) return data;

    for (const key of keys) {
        if (Array.isArray(data?.[key])) return data[key];
    }

    if (Array.isArray(data?.data)) return data.data;

    return [];
};

const getId = (value) => {
    if (!value) return "";

    return typeof value === "object"
        ? value._id || value.id || ""
        : value;
};

const formatDate = (date) => {
    if (!date) return "Not available";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
        return "Not available";
    }

    return parsedDate.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
};

const formatLabel = (value) => {
    if (!value) return "Not available";

    return value
        .replaceAll("-", " ")
        .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

function BugReports() {
    const [bugs, setBugs] = useState([]);
    const [employees, setEmployees] = useState([]);

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [savingId, setSavingId] = useState("");

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [severityFilter, setSeverityFilter] = useState("all");

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [selectedBug, setSelectedBug] = useState(null);

    const [form, setForm] = useState({
        assignedTo: "",
        status: "open",
        severity: "medium",
        adminNotes: "",
    });

    const fetchData = useCallback(async (showRefresh = false) => {
        try {
            if (showRefresh) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setError("");

            const [bugResponse, employeeResponse] = await Promise.all([
                api.get("/bug-reports"),
                api.get("/employees"),
            ]);

            const bugList = getArray(bugResponse, [
                "bugReports",
                "bugs",
            ]);

            const employeeList = getArray(employeeResponse, [
                "employees",
            ]);

            setBugs(bugList);

            setEmployees(
                employeeList.filter(
                    (employee) => employee.isActive !== false
                )
            );
        } catch (err) {
            console.error("Bug report loading error:", err);

            setError(
                err.response?.data?.message ||
                "Unable to load bug reports. Please try again."
            );
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const stats = useMemo(() => ({
        total: bugs.length,

        open: bugs.filter(
            (bug) => bug.status === "open"
        ).length,

        inProgress: bugs.filter(
            (bug) => bug.status === "in-progress"
        ).length,

        resolved: bugs.filter(
            (bug) =>
                ["resolved", "closed"].includes(bug.status)
        ).length,
    }), [bugs]);

    const filteredBugs = useMemo(() => {
        return bugs.filter((bug) => {
            const searchText = search.trim().toLowerCase();

            const searchableValues = [
                bug.title,
                bug.description,
                bug.reportedBy?.name,
                bug.reportedBy?.email,
                bug.project?.name,
                bug.assignedTo?.name,
                bug.task?.title,
            ];

            const matchesSearch = searchableValues.some((value) =>
                String(value || "")
                    .toLowerCase()
                    .includes(searchText)
            );

            const matchesStatus =
                statusFilter === "all" ||
                bug.status === statusFilter;

            const matchesSeverity =
                severityFilter === "all" ||
                bug.severity === severityFilter;

            return (
                matchesSearch &&
                matchesStatus &&
                matchesSeverity
            );
        });
    }, [bugs, search, statusFilter, severityFilter]);

    const openEdit = (bug) => {
        setSelectedBug(bug);

        setForm({
            assignedTo: getId(bug.assignedTo),
            status: bug.status || "open",
            severity: bug.severity || "medium",
            adminNotes: bug.adminNotes || "",
        });

        setError("");
        setSuccess("");
    };

    const closeEdit = () => {
        if (savingId) return;

        setSelectedBug(null);

        setForm({
            assignedTo: "",
            status: "open",
            severity: "medium",
            adminNotes: "",
        });
    };

    const handleFormChange = (field, value) => {
        setForm((previous) => ({
            ...previous,
            [field]: value,
        }));
    };

    const handleSave = async (event) => {
        event.preventDefault();

        if (!selectedBug) return;

        try {
            setSavingId(selectedBug._id);
            setError("");
            setSuccess("");

            const response = await api.patch(
                `/bug-reports/${selectedBug._id}`,
                {
                    assignedTo: form.assignedTo || null,
                    status: form.status,
                    severity: form.severity,
                    adminNotes: form.adminNotes.trim(),
                }
            );

            const updatedBug =
                response.data?.bugReport ||
                response.data?.bug ||
                response.data?.data?.bugReport ||
                response.data?.data?.bug;

            if (updatedBug) {
                setBugs((previous) =>
                    previous.map((bug) =>
                        bug._id === selectedBug._id
                            ? updatedBug
                            : bug
                    )
                );
            } else {
                await fetchData(true);
            }

            setSelectedBug(null);

            setForm({
                assignedTo: "",
                status: "open",
                severity: "medium",
                adminNotes: "",
            });

            setSuccess("Bug report updated successfully.");
        } catch (err) {
            console.error("Bug report update error:", err);

            setError(
                err.response?.data?.message ||
                "Unable to update this bug report."
            );
        } finally {
            setSavingId("");
        }
    };

    const getStatusClass = (status) => {
        return `admin-bug-status admin-bug-status-${status || "open"}`;
    };

    if (loading) {
        return (
            <div className="admin-bugs-page">
                <div className="admin-bugs-loading">
                    <RefreshCw className="spin" size={25} />
                    <p>Loading bug reports...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="admin-bugs-page">
            {/* Page heading */}
            <div className="admin-bugs-header">
                <div>
                    <span className="admin-bugs-eyebrow">
                        WORKFLOW / ISSUE MANAGEMENT
                    </span>

                    <h1>Bug Reports</h1>

                    <p>
                        Monitor employee-reported issues, manage assignments
                        and track bug resolutions.
                    </p>
                </div>

                <button
                    type="button"
                    className="admin-bugs-refresh"
                    onClick={() => fetchData(true)}
                    disabled={refreshing}
                >
                    <RefreshCw
                        size={16}
                        className={refreshing ? "spin" : ""}
                    />
                    {refreshing ? "Refreshing..." : "Refresh"}
                </button>
            </div>

            {/* Alerts */}
            {error && (
                <div className="admin-bugs-alert error">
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
                <div className="admin-bugs-alert success">
                    <CheckCircle size={17} />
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

            {/* Overview */}
            <div className="admin-bugs-section-heading">
                <div>
                    <h2>Issue overview</h2>
                    <p>A quick summary of all reported bugs</p>
                </div>
                <span className="admin-bugs-total-label">
                    {stats.total} total reports
                </span>
            </div>

            <div className="admin-bugs-stats">
                <div className="admin-bug-stat-card stat-total">
                    <div className="admin-bug-stat-top">
                        <span>Total Reports</span>
                        <div className="admin-bug-stat-icon blue">
                            <Bug size={19} />
                        </div>
                    </div>
                    <strong>{stats.total}</strong>
                    <small>All submitted issues</small>
                </div>

                <div className="admin-bug-stat-card stat-open">
                    <div className="admin-bug-stat-top">
                        <span>Open</span>
                        <div className="admin-bug-stat-icon orange">
                            <AlertCircle size={19} />
                        </div>
                    </div>
                    <strong>{stats.open}</strong>
                    <small>Waiting for investigation</small>
                </div>

                <div className="admin-bug-stat-card stat-progress">
                    <div className="admin-bug-stat-top">
                        <span>In Progress</span>
                        <div className="admin-bug-stat-icon purple">
                            <Clock size={19} />
                        </div>
                    </div>
                    <strong>{stats.inProgress}</strong>
                    <small>Currently being investigated</small>
                </div>

                <div className="admin-bug-stat-card stat-resolved">
                    <div className="admin-bug-stat-top">
                        <span>Resolved / Closed</span>
                        <div className="admin-bug-stat-icon green">
                            <CheckCircle size={19} />
                        </div>
                    </div>
                    <strong>{stats.resolved}</strong>
                    <small>Completed issue reports</small>
                </div>
            </div>

            {/* Report list heading */}
            <div className="admin-bugs-section-heading report-heading">
                <div>
                    <h2>All bug reports</h2>
                    <p>
                        Review reports and manage employee investigations
                    </p>
                </div>
                <span className="admin-bugs-result-count">
                    Showing {filteredBugs.length} of {bugs.length}
                </span>
            </div>

            {/* Search and filters */}
            <div className="admin-bugs-toolbar">
                <div className="admin-bugs-search">
                    <Search size={18} />
                    <input
                        type="text"
                        placeholder="Search title, employee, project or task..."
                        value={search}
                        onChange={(event) =>
                            setSearch(event.target.value)
                        }
                    />
                    {search && (
                        <button
                            type="button"
                            onClick={() => setSearch("")}
                            aria-label="Clear search"
                        >
                            <X size={15} />
                        </button>
                    )}
                </div>

                <div className="admin-bugs-filter">
                    <label htmlFor="bug-status-filter">Status</label>
                    <select
                        id="bug-status-filter"
                        value={statusFilter}
                        onChange={(event) =>
                            setStatusFilter(event.target.value)
                        }
                    >
                        <option value="all">All statuses</option>
                        <option value="open">Open</option>
                        <option value="in-progress">In Progress</option>
                        <option value="resolved">Resolved</option>
                        <option value="closed">Closed</option>
                    </select>
                </div>

                <div className="admin-bugs-filter">
                    <label htmlFor="bug-severity-filter">Severity</label>
                    <select
                        id="bug-severity-filter"
                        value={severityFilter}
                        onChange={(event) =>
                            setSeverityFilter(event.target.value)
                        }
                    >
                        <option value="all">All severities</option>
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                        <option value="critical">Critical</option>
                    </select>
                </div>
            </div>

            {/* Bug reports */}
            <div className="admin-bugs-list">
                {filteredBugs.length === 0 ? (
                    <div className="admin-bugs-empty">
                        <div className="admin-bugs-empty-icon">
                            <Bug size={28} />
                        </div>
                        <h3>No bug reports found</h3>
                        <p>
                            {bugs.length === 0
                                ? "There are no submitted bug reports yet."
                                : "Try changing your search or filters."}
                        </p>
                        {(search || statusFilter !== "all" ||
                            severityFilter !== "all") && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearch("");
                                        setStatusFilter("all");
                                        setSeverityFilter("all");
                                    }}
                                >
                                    Clear filters
                                </button>
                            )}
                    </div>
                ) : (
                    filteredBugs.map((bug) => (
                        <article
                            className="admin-bug-card"
                            key={bug._id}
                        >
                            <div className="admin-bug-card-main">
                                <div className="admin-bug-card-top">
                                    <div className="admin-bug-title-wrap">
                                        <div className="admin-bug-icon">
                                            <Bug size={19} />
                                        </div>

                                        <div className="admin-bug-title-content">
                                            <h3>{bug.title}</h3>
                                            <span className="admin-bug-date">
                                                <CalendarDays size={13} />
                                                Reported {formatDate(bug.createdAt)}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="admin-bug-badges">
                                        <span
                                            className={`admin-bug-severity severity-${bug.severity || "medium"}`}
                                        >
                                            <ShieldAlert size={12} />
                                            {formatLabel(bug.severity || "medium")}
                                        </span>

                                        <span className={getStatusClass(bug.status)}>
                                            {formatLabel(bug.status || "open")}
                                        </span>
                                    </div>
                                </div>

                                <p className="admin-bug-description">
                                    {bug.description}
                                </p>

                                <div className="admin-bug-info-grid">
                                    <div className="admin-bug-info-item">
                                        <span className="admin-bug-info-icon">
                                            <User size={15} />
                                        </span>
                                        <div>
                                            <small>Reported by</small>
                                            <strong>
                                                {bug.reportedBy?.name || "Unknown employee"}
                                            </strong>
                                        </div>
                                    </div>

                                    <div className="admin-bug-info-item">
                                        <span className="admin-bug-info-icon">
                                            <FolderKanban size={15} />
                                        </span>
                                        <div>
                                            <small>Project</small>
                                            <strong>
                                                {bug.project?.name || "No project"}
                                            </strong>
                                        </div>
                                    </div>

                                    <div className="admin-bug-info-item">
                                        <span className="admin-bug-info-icon">
                                            <UserCheck size={15} />
                                        </span>
                                        <div>
                                            <small>Assigned to</small>
                                            <strong className={!bug.assignedTo?.name ? "unassigned" : ""}>
                                                {bug.assignedTo?.name || "Unassigned"}
                                            </strong>
                                        </div>
                                    </div>

                                    <div className="admin-bug-info-item">
                                        <span className="admin-bug-info-icon">
                                            <ClipboardList size={15} />
                                        </span>
                                        <div>
                                            <small>Related task</small>
                                            <strong>
                                                {bug.task?.title || "No linked task"}
                                            </strong>
                                        </div>
                                    </div>
                                </div>

                                {bug.adminNotes && (
                                    <div className="admin-bug-notes">
                                        <div className="admin-bug-notes-heading">
                                            <FileText size={14} />
                                            <strong>Admin notes</strong>
                                        </div>
                                        <p>{bug.adminNotes}</p>
                                    </div>
                                )}
                            </div>

                            <div className="admin-bug-card-footer">
                                <div className="admin-bug-update-count">
                                    <MessageSquare size={14} />
                                    <span>
                                        {bug.employeeUpdates?.length || 0} investigation updates
                                    </span>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => openEdit(bug)}
                                >
                                    Manage report
                                    <ChevronRight size={16} />
                                </button>
                            </div>
                        </article>
                    ))
                )}
            </div>

            {/* Manage report modal */}
            {selectedBug && (
                <div
                    className="admin-bug-modal-overlay"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            closeEdit();
                        }
                    }}
                >
                    <form
                        className="admin-bug-modal"
                        onSubmit={handleSave}
                    >
                        <div className="admin-bug-modal-header">
                            <div>
                                <span>ISSUE MANAGEMENT</span>
                                <h2>Manage bug report</h2>
                                <p>Review details and update this report</p>
                            </div>

                            <button
                                type="button"
                                onClick={closeEdit}
                                aria-label="Close"
                                disabled={Boolean(savingId)}
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <div
                            className="admin-bug-modal-body"
                            data-lenis-prevent
                        >
                            <div className="admin-bug-modal-section">
                                <div className="admin-bug-modal-section-title">
                                    <Bug size={16} />
                                    <h3>Report information</h3>
                                </div>

                                <div className="admin-bug-summary">
                                    <strong>{selectedBug.title}</strong>
                                    <p>{selectedBug.description}</p>

                                    <div className="admin-bug-summary-meta">
                                        <span>
                                            <User size={13} />
                                            {selectedBug.reportedBy?.name || "Unknown"}
                                        </span>
                                        <span>
                                            <FolderKanban size={13} />
                                            {selectedBug.project?.name || "No project"}
                                        </span>
                                        <span>
                                            <ClipboardList size={13} />
                                            {selectedBug.task?.title || "No linked task"}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="admin-bug-modal-section">
                                <div className="admin-bug-modal-section-title">
                                    <FileText size={16} />
                                    <h3>Investigation details</h3>
                                </div>

                                <div className="admin-bug-detail-block">
                                    <strong>Steps to reproduce</strong>
                                    <p>{selectedBug.steps || "Not provided"}</p>
                                </div>

                                <div className="admin-bug-detail-block">
                                    <strong>Expected result</strong>
                                    <p>{selectedBug.expected || "Not provided"}</p>
                                </div>

                                <div className="admin-bug-detail-block">
                                    <strong>Actual result</strong>
                                    <p>{selectedBug.actual || "Not provided"}</p>
                                </div>
                            </div>

                            <div className="admin-bug-modal-section">
                                <div className="admin-bug-modal-section-title">
                                    <MessageSquare size={16} />
                                    <h3>Employee investigation history</h3>
                                    <span>
                                        {selectedBug.employeeUpdates?.length || 0}
                                    </span>
                                </div>

                                {selectedBug.employeeUpdates?.length ? (
                                    <div className="admin-bug-timeline">
                                        {selectedBug.employeeUpdates.map(
                                            (update, index) => (
                                                <div
                                                    className="admin-bug-timeline-item"
                                                    key={update._id || index}
                                                >
                                                    <div className="admin-bug-timeline-dot" />
                                                    <div className="admin-bug-timeline-content">
                                                        <p>{update.message}</p>
                                                        <span>
                                                            {update.updatedBy?.name || "Employee"}
                                                            {" · "}
                                                            {formatDate(update.createdAt)}
                                                        </span>
                                                    </div>
                                                </div>
                                            )
                                        )}
                                    </div>
                                ) : (
                                    <div className="admin-bug-no-updates">
                                        No employee investigation updates yet.
                                    </div>
                                )}
                            </div>

                            <div className="admin-bug-modal-section admin-bug-edit-section">
                                <div className="admin-bug-modal-section-title">
                                    <UserCheck size={16} />
                                    <h3>Manage assignment and status</h3>
                                </div>

                                <label>
                                    Assign employee
                                    <select
                                        value={form.assignedTo}
                                        onChange={(event) =>
                                            handleFormChange(
                                                "assignedTo",
                                                event.target.value
                                            )
                                        }
                                    >
                                        <option value="">Unassigned</option>

                                        {employees.map((employee) => (
                                            <option
                                                key={employee._id}
                                                value={employee._id}
                                            >
                                                {employee.name} ({employee.email})
                                            </option>
                                        ))}
                                    </select>
                                </label>

                                <div className="admin-bug-form-grid">
                                    <label>
                                        Bug status
                                        <select
                                            value={form.status}
                                            onChange={(event) =>
                                                handleFormChange(
                                                    "status",
                                                    event.target.value
                                                )
                                            }
                                        >
                                            <option value="open">Open</option>
                                            <option value="in-progress">
                                                In Progress
                                            </option>
                                            <option value="resolved">Resolved</option>
                                            <option value="closed">Closed</option>
                                        </select>
                                    </label>

                                    <label>
                                        Severity
                                        <select
                                            value={form.severity}
                                            onChange={(event) =>
                                                handleFormChange(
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
                                    </label>
                                </div>

                                <label>
                                    Admin notes
                                    <textarea
                                        rows="4"
                                        maxLength="2000"
                                        placeholder="Add instructions or investigation notes for the employee..."
                                        value={form.adminNotes}
                                        onChange={(event) =>
                                            handleFormChange(
                                                "adminNotes",
                                                event.target.value
                                            )
                                        }
                                    />
                                    <small className="admin-bug-character-count">
                                        {form.adminNotes.length}/2000 characters
                                    </small>
                                </label>
                            </div>
                        </div>

                        <div className="admin-bug-modal-footer">
                            <button
                                type="button"
                                className="admin-bug-cancel"
                                onClick={closeEdit}
                                disabled={Boolean(savingId)}
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                className="admin-bug-save"
                                disabled={Boolean(savingId)}
                            >
                                <Save size={16} />
                                {savingId ? "Saving..." : "Save changes"}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}

export default BugReports;
