
import { useEffect, useState } from "react";
import {
    Bug,
    RefreshCw,
    Search,
    AlertCircle,
    Clock,
    CheckCircle2,
    MessageSquare,
    Send,
    User,
    FolderKanban,
} from "lucide-react";

import api from "../../services/api";
import "./AssignedBugs.css";

const getArray = (response) => {
    const data = response?.data;

    if (Array.isArray(data?.bugs)) return data.bugs;
    if (Array.isArray(data?.data?.bugs)) return data.data.bugs;
    if (Array.isArray(data)) return data;

    return [];
};

const formatDate = (date) => {
    if (!date) return "—";

    return new Date(date).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};

const severityLabels = {
    low: "Low",
    medium: "Medium",
    high: "High",
    critical: "Critical",
};

const statusLabels = {
    open: "Open",
    "in-progress": "In Progress",
    resolved: "Resolved",
    closed: "Closed",
};

function AssignedBugs() {
    const [bugs, setBugs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [updatingId, setUpdatingId] = useState(null);

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");

    const [messages, setMessages] = useState({});
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const fetchAssignedBugs = async () => {
        setLoading(true);
        setError("");

        try {
            const response = await api.get("/employee/bugs/assigned");

            setBugs(getArray(response));
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load assigned bugs."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAssignedBugs();
    }, []);

    const handleMessageChange = (bugId, value) => {
        setMessages((previous) => ({
            ...previous,
            [bugId]: value,
        }));
    };

    const handleAddUpdate = async (bug) => {
        const message = messages[bug._id]?.trim();

        setError("");
        setSuccess("");

        if (!message) {
            setError("Please enter an investigation update.");
            return;
        }

        if (message.length > 2000) {
            setError("Update cannot exceed 2000 characters.");
            return;
        }

        if (["resolved", "closed"].includes(bug.status)) {
            setError("This bug is already resolved or closed.");
            return;
        }

        setUpdatingId(bug._id);

        try {
            const response = await api.patch(
                `/employee/bugs/${bug._id}/updates`,
                { message }
            );

            const updatedBug = response.data?.bug;

            if (updatedBug) {
                setBugs((previous) =>
                    previous.map((item) =>
                        item._id === bug._id ? updatedBug : item
                    )
                );
            } else {
                await fetchAssignedBugs();
            }

            setMessages((previous) => ({
                ...previous,
                [bug._id]: "",
            }));

            setSuccess("Investigation update submitted successfully.");
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to submit your investigation update."
            );
        } finally {
            setUpdatingId(null);
        }
    };

    const filteredBugs = bugs.filter((bug) => {
        const searchText = search.toLowerCase();

        const matchesSearch =
            bug.title?.toLowerCase().includes(searchText) ||
            bug.description?.toLowerCase().includes(searchText) ||
            bug.project?.name?.toLowerCase().includes(searchText) ||
            bug.reportedBy?.name?.toLowerCase().includes(searchText);

        const matchesStatus =
            statusFilter === "all" ||
            bug.status === statusFilter;

        return matchesSearch && matchesStatus;
    });

    const openCount = bugs.filter(
        (bug) => bug.status === "open"
    ).length;

    const progressCount = bugs.filter(
        (bug) => bug.status === "in-progress"
    ).length;

    const completedCount = bugs.filter(
        (bug) =>
            bug.status === "resolved" ||
            bug.status === "closed"
    ).length;

    return (
        <div className="assigned-bugs-page">

            {/* Header */}
            <div className="assigned-bugs-header">
                <div>
                    <span className="assigned-bugs-eyebrow">
                        EMPLOYEE WORKSPACE
                    </span>

                    <h1>Assigned Bugs</h1>

                    <p>
                        Investigate assigned issues and keep Admin updated.
                    </p>
                </div>

                <button
                    type="button"
                    className="assigned-bugs-refresh"
                    onClick={fetchAssignedBugs}
                    disabled={loading}
                >
                    <RefreshCw
                        size={17}
                        className={loading ? "assigned-bugs-spin" : ""}
                    />
                    Refresh
                </button>
            </div>

            {/* Alerts */}
            {error && (
                <div className="assigned-bugs-alert error">
                    <AlertCircle size={17} />
                    <span>{error}</span>
                    <button
                        type="button"
                        onClick={() => setError("")}
                    >
                        ×
                    </button>
                </div>
            )}

            {success && (
                <div className="assigned-bugs-alert success">
                    <CheckCircle2 size={17} />
                    <span>{success}</span>
                    <button
                        type="button"
                        onClick={() => setSuccess("")}
                    >
                        ×
                    </button>
                </div>
            )}

            {/* Statistics */}
            <div className="assigned-bugs-stats">
                <div className="assigned-bugs-stat">
                    <div className="assigned-bugs-stat-icon blue">
                        <Bug size={21} />
                    </div>
                    <div>
                        <span>Total Assigned</span>
                        <strong>{bugs.length}</strong>
                    </div>
                </div>

                <div className="assigned-bugs-stat">
                    <div className="assigned-bugs-stat-icon orange">
                        <AlertCircle size={21} />
                    </div>
                    <div>
                        <span>Open</span>
                        <strong>{openCount}</strong>
                    </div>
                </div>

                <div className="assigned-bugs-stat">
                    <div className="assigned-bugs-stat-icon purple">
                        <Clock size={21} />
                    </div>
                    <div>
                        <span>In Progress</span>
                        <strong>{progressCount}</strong>
                    </div>
                </div>

                <div className="assigned-bugs-stat">
                    <div className="assigned-bugs-stat-icon green">
                        <CheckCircle2 size={21} />
                    </div>
                    <div>
                        <span>Resolved / Closed</span>
                        <strong>{completedCount}</strong>
                    </div>
                </div>
            </div>

            {/* Filters */}
            <div className="assigned-bugs-toolbar">
                <div className="assigned-bugs-search">
                    <Search size={17} />
                    <input
                        type="text"
                        placeholder="Search assigned bugs..."
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                    />
                </div>

                <select
                    value={statusFilter}
                    onChange={(event) =>
                        setStatusFilter(event.target.value)
                    }
                >
                    <option value="all">All Status</option>
                    <option value="open">Open</option>
                    <option value="in-progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                    <option value="closed">Closed</option>
                </select>
            </div>

            {/* Bug List */}
            {loading ? (
                <div className="assigned-bugs-empty">
                    <RefreshCw
                        size={27}
                        className="assigned-bugs-spin"
                    />
                    <p>Loading assigned bugs...</p>
                </div>
            ) : filteredBugs.length === 0 ? (
                <div className="assigned-bugs-empty">
                    <Bug size={35} />
                    <h3>No assigned bugs found</h3>
                    <p>
                        Bugs assigned to you by Admin will appear here.
                    </p>
                </div>
            ) : (
                <div className="assigned-bugs-list">
                    {filteredBugs.map((bug) => {
                        const isClosed = [
                            "resolved",
                            "closed",
                        ].includes(bug.status);

                        const updates = bug.employeeUpdates || [];

                        return (
                            <article
                                className="assigned-bug-card"
                                key={bug._id}
                            >
                                {/* Bug Header */}
                                <div className="assigned-bug-top">
                                    <div className="assigned-bug-title-area">
                                        <div className="assigned-bug-icon">
                                            <Bug size={21} />
                                        </div>

                                        <div>
                                            <h3>{bug.title}</h3>
                                            <span className="assigned-bug-date">
                                                Updated {formatDate(bug.updatedAt)}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="assigned-bug-badges">
                                        <span
                                            className={`assigned-bug-severity severity-${bug.severity}`}
                                        >
                                            {severityLabels[bug.severity] ||
                                                bug.severity}
                                        </span>

                                        <span
                                            className={`assigned-bug-status status-${bug.status}`}
                                        >
                                            {statusLabels[bug.status] ||
                                                bug.status}
                                        </span>
                                    </div>
                                </div>

                                {/* Description */}
                                <div className="assigned-bug-description">
                                    <h4>Description</h4>
                                    <p>{bug.description}</p>
                                </div>

                                {/* Details */}
                                <div className="assigned-bug-details">
                                    <div>
                                        <FolderKanban size={16} />
                                        <span>
                                            {bug.project?.name || "Project not available"}
                                        </span>
                                    </div>

                                    <div>
                                        <User size={16} />
                                        <span>
                                            Reported by: {bug.reportedBy?.name || "Employee"}
                                        </span>
                                    </div>

                                    <div>
                                        <Clock size={16} />
                                        <span>
                                            Created: {formatDate(bug.createdAt)}
                                        </span>
                                    </div>
                                </div>

                                {/* Investigation Updates */}
                                <div className="assigned-bug-updates">
                                    <div className="assigned-bug-section-title">
                                        <MessageSquare size={17} />
                                        <h4>Investigation History</h4>
                                        <span>{updates.length} updates</span>
                                    </div>

                                    {updates.length === 0 ? (
                                        <p className="assigned-bug-no-updates">
                                            No investigation updates yet.
                                        </p>
                                    ) : (
                                        <div className="assigned-bug-update-list">
                                            {updates.map((update, index) => (
                                                <div
                                                    className="assigned-bug-update"
                                                    key={update._id || index}
                                                >
                                                    <div className="assigned-bug-update-dot" />

                                                    <div>
                                                        <p>{update.message}</p>
                                                        <span>
                                                            {formatDate(update.createdAt)}
                                                        </span>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* Add Update */}
                                {!isClosed && (
                                    <div className="assigned-bug-add-update">
                                        <label htmlFor={`update-${bug._id}`}>
                                            Add Investigation Update
                                        </label>

                                        <textarea
                                            id={`update-${bug._id}`}
                                            rows={3}
                                            maxLength={2000}
                                            placeholder="Describe what you investigated, what you found, or your progress..."
                                            value={messages[bug._id] || ""}
                                            onChange={(event) =>
                                                handleMessageChange(
                                                    bug._id,
                                                    event.target.value
                                                )
                                            }
                                        />

                                        <div className="assigned-bug-update-footer">
                                            <span>
                                                {(messages[bug._id] || "").length}/2000
                                                characters
                                            </span>

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    handleAddUpdate(bug)
                                                }
                                                disabled={
                                                    updatingId === bug._id ||
                                                    !(messages[bug._id] || "").trim()
                                                }
                                            >
                                                {updatingId === bug._id ? (
                                                    <>
                                                        <RefreshCw
                                                            size={15}
                                                            className="assigned-bugs-spin"
                                                        />
                                                        Sending...
                                                    </>
                                                ) : (
                                                    <>
                                                        <Send size={15} />
                                                        Submit Update
                                                    </>
                                                )}
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {isClosed && (
                                    <div className="assigned-bug-closed-message">
                                        <CheckCircle2 size={17} />
                                        This bug report is {statusLabels[bug.status]?.toLowerCase()}.
                                        Updates are no longer accepted.
                                    </div>
                                )}
                            </article>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

export default AssignedBugs;
