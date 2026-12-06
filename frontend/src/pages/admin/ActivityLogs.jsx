
import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Activity,
    RefreshCw,
    Search,
    ShieldCheck,
    Monitor,
    Smartphone,
    Tablet,
    Clock,
    User,
    X,
    AlertCircle,
    Ban,
    CalendarDays,
    Globe,
    CheckCircle2,
    History,
} from "lucide-react";

import api from "../../services/api";
import "./ActivityLogs.css";

// Get the useful data from the API response.
const getResponseData = (response) => {
    return response?.data?.data || response?.data || {};
};

// Get an ID from a MongoDB document or populated user.
const getId = (item) => {
    return String(item?._id || item?.id || item || "");
};

// Convert a date into a readable Indian date and time.
const formatDate = (value) => {
    if (!value) return "Not available";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "Not available";
    }

    return date.toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
    });
};

// Convert "employee-login" into "Employee Login".
const formatAction = (action = "") => {
    return action
        .split("-")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
};

// Select an icon based on the device information.
const getDeviceIcon = (device = "", userAgent = "") => {
    const deviceText = `${device} ${userAgent}`.toLowerCase();

    if (/ipad|tablet/.test(deviceText)) {
        return Tablet;
    }

    if (/mobile|android|iphone/.test(deviceText)) {
        return Smartphone;
    }

    return Monitor;
};

// Convert session status into a readable label.
const formatStatus = (status = "unknown") => {
    return status
        .split("-")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
};

// Reusable loading display.
const LoadingState = ({ message }) => (
    <div className="wf-activity-state">
        <RefreshCw size={28} className="wf-activity-spinner" />
        <h3>Loading...</h3>
        <p>{message}</p>
    </div>
);

// Reusable empty display.
const EmptyState = ({ icon: Icon, title, message }) => (
    <div className="wf-activity-state">
        <div className="wf-activity-state-icon">
            <Icon size={28} />
        </div>
        <h3>{title}</h3>
        <p>{message}</p>
    </div>
);

// Reusable search input.
const SearchInput = ({ value, onChange, placeholder }) => (
    <div className="wf-activity-search">
        <Search size={18} />
        <input
            type="text"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder={placeholder}
        />
        {value && (
            <button
                type="button"
                className="wf-search-clear"
                onClick={() => onChange("")}
                aria-label="Clear search"
            >
                <X size={15} />
            </button>
        )}
    </div>
);

// Reusable statistics card.
const StatCard = ({ icon: Icon, label, value, color }) => (
    <div className="wf-session-stat-card">
        <div className={`wf-stat-icon ${color}`}>
            <Icon size={21} />
        </div>

        <div>
            <p>{label}</p>
            <h3>{value}</h3>
        </div>
    </div>
);

const ActivityLogs = () => {
    // Which page tab is currently selected?
    const [activeTab, setActiveTab] = useState("activities");

    // Data received from the backend.
    const [activities, setActivities] = useState([]);
    const [sessions, setSessions] = useState([]);

    // Loading states.
    const [loadingActivities, setLoadingActivities] = useState(true);
    const [loadingSessions, setLoadingSessions] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    // Activity filters.
    const [activitySearch, setActivitySearch] = useState("");
    const [activityFilter, setActivityFilter] = useState("all");
    const [userFilter, setUserFilter] = useState("all");

    // Session filters.
    const [sessionSearch, setSessionSearch] = useState("");
    const [sessionFilter, setSessionFilter] = useState("all");

    // Session currently being revoked.
    const [revokingId, setRevokingId] = useState("");

    // Error message shown on the page.
    const [error, setError] = useState("");

    // -----------------------------------------
    // 1. Fetch activity logs from the backend
    // -----------------------------------------
    const fetchActivities = useCallback(async () => {
        setLoadingActivities(true);

        try {
            const response = await api.get("/activities?limit=100");
            const data = getResponseData(response);

            setActivities(
                Array.isArray(data.activities) ? data.activities : []
            );
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load activity logs."
            );
        } finally {
            setLoadingActivities(false);
        }
    }, []);

    // -----------------------------------------
    // 2. Fetch login sessions from the backend
    // -----------------------------------------
    const fetchSessions = useCallback(async () => {
        setLoadingSessions(true);

        try {
            const response = await api.get("/sessions?limit=200");
            const data = getResponseData(response);

            setSessions(
                Array.isArray(data.sessions) ? data.sessions : []
            );
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load login sessions."
            );
        } finally {
            setLoadingSessions(false);
        }
    }, []);

    // -----------------------------------------
    // 3. Refresh both sections
    // -----------------------------------------
    const refreshAll = async () => {
        setRefreshing(true);
        setError("");

        try {
            await Promise.all([
                fetchActivities(),
                fetchSessions(),
            ]);
        } finally {
            setRefreshing(false);
        }
    };

    // Load both sections when the page opens.
    useEffect(() => {
        fetchActivities();
        fetchSessions();
    }, [fetchActivities, fetchSessions]);

    // -----------------------------------------
    // 4. Get unique users for the user filter
    // -----------------------------------------
    const uniqueUsers = useMemo(() => {
        const usersMap = new Map();

        activities.forEach((activity) => {
            if (activity.user?._id || activity.user?.id) {
                usersMap.set(getId(activity.user), activity.user);
            }
        });

        return Array.from(usersMap.values());
    }, [activities]);

    // -----------------------------------------
    // 5. Filter activity logs
    // -----------------------------------------
    const filteredActivities = useMemo(() => {
        return activities.filter((activity) => {
            const searchText = activitySearch.trim().toLowerCase();

            const searchableValues = [
                activity.description,
                activity.action,
                activity.user?.name,
                activity.user?.email,
            ];

            const matchesSearch =
                !searchText ||
                searchableValues.some((value) =>
                    String(value || "").toLowerCase().includes(searchText)
                );

            const matchesAction =
                activityFilter === "all" ||
                activity.action === activityFilter;

            const matchesUser =
                userFilter === "all" ||
                getId(activity.user) === userFilter;

            return matchesSearch && matchesAction && matchesUser;
        });
    }, [activities, activitySearch, activityFilter, userFilter]);

    // -----------------------------------------
    // 6. Filter login sessions
    // -----------------------------------------
    const filteredSessions = useMemo(() => {
        return sessions.filter((session) => {
            const searchText = sessionSearch.trim().toLowerCase();

            const searchableValues = [
                session.user?.name,
                session.user?.email,
                session.ipAddress,
                session.deviceInfo,
                session.userAgent,
            ];

            const matchesSearch =
                !searchText ||
                searchableValues.some((value) =>
                    String(value || "").toLowerCase().includes(searchText)
                );

            const matchesStatus =
                sessionFilter === "all" ||
                session.status === sessionFilter;

            return matchesSearch && matchesStatus;
        });
    }, [sessions, sessionSearch, sessionFilter]);

    // -----------------------------------------
    // 7. Calculate session statistics
    // -----------------------------------------
    const sessionCounts = useMemo(() => ({
        total: sessions.length,
        active: sessions.filter(
            (session) => session.status === "active"
        ).length,
        revoked: sessions.filter(
            (session) => session.status === "revoked"
        ).length,
        expired: sessions.filter(
            (session) => session.status === "expired"
        ).length,
    }), [sessions]);

    // -----------------------------------------
    // 8. Revoke an active login session
    // -----------------------------------------
    const handleRevoke = async (session) => {
        const sessionId = getId(session);

        if (!sessionId || revokingId) return;

        const confirmed = window.confirm(
            `Revoke the login session for ${session.user?.name || "this user"
            }? They will need to log in again.`
        );

        if (!confirmed) return;

        setRevokingId(sessionId);
        setError("");

        try {
            // Send revoke request to the backend.
            await api.patch(`/sessions/${sessionId}/revoke`);

            // Update the session immediately in the UI.
            setSessions((previousSessions) =>
                previousSessions.map((item) =>
                    getId(item) === sessionId
                        ? {
                            ...item,
                            status: "revoked",
                            revokedAt: new Date().toISOString(),
                            revokedReason: "Revoked by Admin",
                        }
                        : item
                )
            );

            // Reload activity logs to show the revoke action.
            await fetchActivities();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to revoke this session."
            );
        } finally {
            setRevokingId("");
        }
    };

    return (
        <div className="wf-activity-page">

            {/* PAGE HEADER */}
            <header className="wf-activity-heading">
                <div>
                    <span className="wf-activity-eyebrow">
                        ADMINISTRATION
                    </span>

                    <h1>Activity & Sessions</h1>

                    <p>
                        Track user actions, monitor login devices, and
                        manage account sessions.
                    </p>
                </div>

                <button
                    className="wf-activity-refresh"
                    onClick={refreshAll}
                    disabled={refreshing}
                >
                    <RefreshCw
                        size={17}
                        className={refreshing ? "wf-activity-spinner" : ""}
                    />
                    {refreshing ? "Refreshing..." : "Refresh"}
                </button>
            </header>

            {/* ERROR MESSAGE */}
            {error && (
                <div className="wf-activity-error">
                    <AlertCircle size={19} />

                    <span>{error}</span>

                    <button
                        onClick={() => setError("")}
                        aria-label="Close error"
                    >
                        <X size={18} />
                    </button>
                </div>
            )}

            {/* PAGE TABS */}
            <div className="wf-activity-tabs">
                <button
                    className={
                        activeTab === "activities" ? "active" : ""
                    }
                    onClick={() => setActiveTab("activities")}
                >
                    <Activity size={18} />
                    Activity Logs
                    <span>{activities.length}</span>
                </button>

                <button
                    className={
                        activeTab === "sessions" ? "active" : ""
                    }
                    onClick={() => setActiveTab("sessions")}
                >
                    <ShieldCheck size={18} />
                    Login Sessions
                    <span>{sessions.length}</span>
                </button>
            </div>

            {/* =====================================
                ACTIVITY LOGS TAB
            ====================================== */}
            {activeTab === "activities" && (
                <section className="wf-activity-section">

                    <div className="wf-activity-section-heading">
                        <div>
                            <h2>Recent Activities</h2>
                            <p>
                                View actions performed by Admins and Employees.
                            </p>
                        </div>

                        <span className="wf-activity-count">
                            {filteredActivities.length} results
                        </span>
                    </div>

                    {/* SEARCH AND FILTERS */}
                    <div className="wf-activity-filters">
                        <SearchInput
                            value={activitySearch}
                            onChange={setActivitySearch}
                            placeholder="Search by user or activity..."
                        />

                        <select
                            value={activityFilter}
                            onChange={(event) =>
                                setActivityFilter(event.target.value)
                            }
                        >
                            <option value="all">All activity types</option>

                            {[...new Set(
                                activities.map((item) => item.action)
                            )]
                                .filter(Boolean)
                                .sort()
                                .map((action) => (
                                    <option key={action} value={action}>
                                        {formatAction(action)}
                                    </option>
                                ))}
                        </select>

                        <select
                            value={userFilter}
                            onChange={(event) =>
                                setUserFilter(event.target.value)
                            }
                        >
                            <option value="all">All users</option>

                            {uniqueUsers.map((user) => (
                                <option
                                    key={getId(user)}
                                    value={getId(user)}
                                >
                                    {user.name || user.email}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* ACTIVITY LIST */}
                    {loadingActivities ? (
                        <LoadingState message="Please wait while we load activity records." />
                    ) : filteredActivities.length === 0 ? (
                        <EmptyState
                            icon={History}
                            title="No activities found"
                            message="Try changing your search or filters."
                        />
                    ) : (
                        <div className="wf-activity-list">
                            {filteredActivities.map((item) => (
                                <article
                                    className="wf-activity-item"
                                    key={
                                        getId(item) ||
                                        `${item.action}-${item.createdAt}`
                                    }
                                >
                                    <div className="wf-activity-icon">
                                        <Activity size={19} />
                                    </div>

                                    <div className="wf-activity-item-content">
                                        <div className="wf-activity-item-top">
                                            <div className="wf-activity-user">
                                                <strong>
                                                    {item.user?.name ||
                                                        "Unknown user"}
                                                </strong>

                                                <span className="wf-activity-role">
                                                    {item.user?.role || "user"}
                                                </span>
                                            </div>

                                            <span className="wf-activity-date">
                                                <Clock size={14} />
                                                {formatDate(item.createdAt)}
                                            </span>
                                        </div>

                                        <p className="wf-activity-description">
                                            {item.description ||
                                                "No description available."}
                                        </p>

                                        <div className="wf-activity-meta">
                                            <span className="wf-activity-action">
                                                {formatAction(item.action)}
                                            </span>

                                            {item.ipAddress && (
                                                <span>
                                                    <Globe size={13} />
                                                    {item.ipAddress}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}
                </section>
            )}

            {/* =====================================
                LOGIN SESSIONS TAB
            ====================================== */}
            {activeTab === "sessions" && (
                <section className="wf-activity-section">

                    {/* SESSION STATISTICS */}
                    <div className="wf-session-stats">
                        <StatCard
                            icon={Monitor}
                            label="Total Sessions"
                            value={sessionCounts.total}
                            color="blue"
                        />

                        <StatCard
                            icon={CheckCircle2}
                            label="Active Sessions"
                            value={sessionCounts.active}
                            color="green"
                        />

                        <StatCard
                            icon={Ban}
                            label="Revoked Sessions"
                            value={sessionCounts.revoked}
                            color="red"
                        />

                        <StatCard
                            icon={Clock}
                            label="Expired Sessions"
                            value={sessionCounts.expired}
                            color="orange"
                        />
                    </div>

                    <div className="wf-activity-section-heading">
                        <div>
                            <h2>Login Sessions</h2>
                            <p>
                                Monitor logged-in devices and revoke access
                                when necessary.
                            </p>
                        </div>

                        <span className="wf-activity-count">
                            {filteredSessions.length} results
                        </span>
                    </div>

                    {/* SESSION SEARCH AND FILTER */}
                    <div className="wf-activity-filters">
                        <SearchInput
                            value={sessionSearch}
                            onChange={setSessionSearch}
                            placeholder="Search user, device or IP..."
                        />

                        <select
                            value={sessionFilter}
                            onChange={(event) =>
                                setSessionFilter(event.target.value)
                            }
                        >
                            <option value="all">All statuses</option>
                            <option value="active">Active</option>
                            <option value="logged-out">Logged out</option>
                            <option value="revoked">Revoked</option>
                            <option value="expired">Expired</option>
                        </select>
                    </div>

                    {/* SESSION LIST */}
                    {loadingSessions ? (
                        <LoadingState message="Please wait while we load login sessions." />
                    ) : filteredSessions.length === 0 ? (
                        <EmptyState
                            icon={ShieldCheck}
                            title="No sessions found"
                            message="Try changing your search or status filter."
                        />
                    ) : (
                        <div className="wf-session-list">
                            {filteredSessions.map((session) => {
                                const DeviceIcon = getDeviceIcon(
                                    session.deviceInfo,
                                    session.userAgent
                                );

                                const sessionId = getId(session);

                                return (
                                    <article
                                        className="wf-session-card"
                                        key={sessionId}
                                    >
                                        {/* DEVICE ICON */}
                                        <div className="wf-session-device-icon">
                                            <DeviceIcon size={25} />
                                        </div>

                                        {/* SESSION INFORMATION */}
                                        <div className="wf-session-main">
                                            <div className="wf-session-user-row">
                                                <div>
                                                    <h3>
                                                        {session.user?.name ||
                                                            "Unknown user"}
                                                    </h3>

                                                    <p>
                                                        {session.user?.email ||
                                                            "No email available"}
                                                    </p>
                                                </div>

                                                <span
                                                    className={`wf-session-status ${session.status || "unknown"}`}
                                                >
                                                    {formatStatus(session.status)}
                                                </span>
                                            </div>

                                            <div className="wf-session-details">
                                                <span>
                                                    <User size={15} />
                                                    {session.user?.role || "User"}
                                                </span>

                                                <span>
                                                    <Monitor size={15} />
                                                    {session.deviceInfo ||
                                                        "Device not identified"}
                                                </span>

                                                <span>
                                                    <Globe size={15} />
                                                    {session.ipAddress ||
                                                        "IP unavailable"}
                                                </span>

                                                <span>
                                                    <Clock size={15} />
                                                    Last active:{" "}
                                                    {formatDate(
                                                        session.lastActivityAt
                                                    )}
                                                </span>

                                                <span>
                                                    <CalendarDays size={15} />
                                                    Expires:{" "}
                                                    {formatDate(
                                                        session.expiresAt
                                                    )}
                                                </span>
                                            </div>

                                            {session.userAgent && (
                                                <p className="wf-session-user-agent">
                                                    {session.userAgent}
                                                </p>
                                            )}
                                        </div>

                                        {/* REVOKE BUTTON */}
                                        {session.status === "active" && (
                                            <button
                                                className="wf-session-revoke"
                                                onClick={() =>
                                                    handleRevoke(session)
                                                }
                                                disabled={
                                                    revokingId === sessionId
                                                }
                                            >
                                                <Ban size={15} />

                                                {revokingId === sessionId
                                                    ? "Revoking..."
                                                    : "Revoke session"}
                                            </button>
                                        )}
                                    </article>
                                );
                            })}
                        </div>
                    )}
                </section>
            )}
        </div>
    );
};

export default ActivityLogs;
