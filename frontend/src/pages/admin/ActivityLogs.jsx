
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
    Filter,
    XCircle,
    CheckCircle,
    AlertCircle,
    LogOut,
    Ban,
} from "lucide-react";

import api from "../../services/api";
import "./ActivityLogs.css";

const getData = (response) =>
    response?.data?.data || response?.data || {};

const getId = (value) =>
    String(value?._id || value?.id || value || "");

const formatDate = (value) => {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
    });
};

const formatAction = (value = "") =>
    value
        .split("-")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");

const getSessionStatusClass = (status) => {
    switch (status) {
        case "active":
            return "active";
        case "logged-out":
            return "logged-out";
        case "revoked":
            return "revoked";
        case "expired":
            return "expired";
        default:
            return "unknown";
    }
};

const getDeviceIcon = (device = "", userAgent = "") => {
    const value = `${device} ${userAgent}`.toLowerCase();

    if (/mobile|android|iphone/.test(value)) return Smartphone;
    if (/ipad|tablet/.test(value)) return Tablet;

    return Monitor;
};

const ActivityLogs = () => {
    const [activeTab, setActiveTab] = useState("activities");

    const [activities, setActivities] = useState([]);
    const [sessions, setSessions] = useState([]);

    const [loadingActivities, setLoadingActivities] = useState(true);
    const [loadingSessions, setLoadingSessions] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const [activitySearch, setActivitySearch] = useState("");
    const [activityFilter, setActivityFilter] = useState("all");
    const [userFilter, setUserFilter] = useState("all");

    const [sessionSearch, setSessionSearch] = useState("");
    const [sessionFilter, setSessionFilter] = useState("all");

    const [revokingId, setRevokingId] = useState("");
    const [error, setError] = useState("");

    const fetchActivities = useCallback(async () => {
        setLoadingActivities(true);

        try {
            const response = await api.get("/activities?limit=100");
            const data = getData(response);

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

    const fetchSessions = useCallback(async () => {
        setLoadingSessions(true);

        try {
            const response = await api.get("/sessions?limit=200");
            const data = getData(response);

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

    const refreshAll = async () => {
        setRefreshing(true);
        setError("");

        await Promise.all([
            fetchActivities(),
            fetchSessions(),
        ]);

        setRefreshing(false);
    };

    useEffect(() => {
        fetchActivities();
        fetchSessions();
    }, [fetchActivities, fetchSessions]);

    const uniqueUsers = useMemo(() => {
        const map = new Map();

        activities.forEach((item) => {
            if (item.user?._id) {
                map.set(getId(item.user), item.user);
            }
        });

        return Array.from(map.values());
    }, [activities]);

    const filteredActivities = useMemo(() => {
        return activities.filter((item) => {
            const searchText = activitySearch.trim().toLowerCase();

            const matchesSearch =
                !searchText ||
                [
                    item.description,
                    item.action,
                    item.user?.name,
                    item.user?.email,
                ]
                    .filter(Boolean)
                    .some((value) =>
                        String(value).toLowerCase().includes(searchText)
                    );

            const matchesAction =
                activityFilter === "all" ||
                item.action === activityFilter;

            const matchesUser =
                userFilter === "all" ||
                getId(item.user) === userFilter;

            return matchesSearch && matchesAction && matchesUser;
        });
    }, [
        activities,
        activitySearch,
        activityFilter,
        userFilter,
    ]);

    const filteredSessions = useMemo(() => {
        return sessions.filter((session) => {
            const searchText = sessionSearch.trim().toLowerCase();

            const matchesSearch =
                !searchText ||
                [
                    session.user?.name,
                    session.user?.email,
                    session.ipAddress,
                    session.deviceInfo,
                    session.userAgent,
                ]
                    .filter(Boolean)
                    .some((value) =>
                        String(value).toLowerCase().includes(searchText)
                    );

            const matchesStatus =
                sessionFilter === "all" ||
                session.status === sessionFilter;

            return matchesSearch && matchesStatus;
        });
    }, [sessions, sessionSearch, sessionFilter]);

    const sessionCounts = useMemo(() => ({
        total: sessions.length,
        active: sessions.filter((item) => item.status === "active").length,
        revoked: sessions.filter((item) => item.status === "revoked").length,
        expired: sessions.filter((item) => item.status === "expired").length,
    }), [sessions]);

    const handleRevoke = async (session) => {
        const sessionId = getId(session);

        if (!sessionId || revokingId) return;

        const confirmed = window.confirm(
            `Revoke the login session for ${session.user?.name || "this user"}? They will need to log in again.`
        );

        if (!confirmed) return;

        setRevokingId(sessionId);
        setError("");

        try {
            await api.patch(`/sessions/${sessionId}/revoke`);

            setSessions((previous) =>
                previous.map((item) =>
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
            <div className="wf-activity-heading">
                <div>
                    <span className="wf-activity-eyebrow">
                        ADMINISTRATION
                    </span>
                    <h1>Activity & Sessions</h1>
                    <p>
                        Monitor user activity and manage login sessions.
                    </p>
                </div>

                <button
                    className="wf-activity-refresh"
                    onClick={refreshAll}
                    disabled={refreshing}
                >
                    <RefreshCw
                        size={17}
                        className={refreshing ? "wf-spin" : ""}
                    />
                    Refresh
                </button>
            </div>

            {error && (
                <div className="wf-activity-error">
                    <AlertCircle size={18} />
                    <span>{error}</span>
                    <button onClick={() => setError("")}>
                        <XCircle size={17} />
                    </button>
                </div>
            )}

            <div className="wf-activity-tabs">
                <button
                    className={activeTab === "activities" ? "active" : ""}
                    onClick={() => setActiveTab("activities")}
                >
                    <Activity size={17} />
                    Activity Logs
                </button>

                <button
                    className={activeTab === "sessions" ? "active" : ""}
                    onClick={() => setActiveTab("sessions")}
                >
                    <ShieldCheck size={17} />
                    Login Sessions
                </button>
            </div>

            {activeTab === "activities" && (
                <section className="wf-activity-section">
                    <div className="wf-activity-section-heading">
                        <div>
                            <h2>Recent Activities</h2>
                            <p>
                                Review actions performed across WorkFlow.
                            </p>
                        </div>

                        <span className="wf-activity-count">
                            {filteredActivities.length} activities
                        </span>
                    </div>

                    <div className="wf-activity-filters">
                        <div className="wf-activity-search">
                            <Search size={17} />
                            <input
                                value={activitySearch}
                                onChange={(event) =>
                                    setActivitySearch(event.target.value)
                                }
                                placeholder="Search activity or user..."
                            />
                        </div>

                        <select
                            value={activityFilter}
                            onChange={(event) =>
                                setActivityFilter(event.target.value)
                            }
                        >
                            <option value="all">All activity types</option>
                            {[...new Set(activities.map((item) => item.action))]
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
                                <option key={getId(user)} value={getId(user)}>
                                    {user.name || user.email}
                                </option>
                            ))}
                        </select>
                    </div>

                    {loadingActivities ? (
                        <div className="wf-activity-empty">
                            <RefreshCw className="wf-spin" size={24} />
                            <p>Loading activities...</p>
                        </div>
                    ) : filteredActivities.length === 0 ? (
                        <div className="wf-activity-empty">
                            <Activity size={32} />
                            <h3>No activities found</h3>
                            <p>Try changing your search or filters.</p>
                        </div>
                    ) : (
                        <div className="wf-activity-list">
                            {filteredActivities.map((item) => (
                                <div
                                    className="wf-activity-item"
                                    key={getId(item) || `${item.action}-${item.createdAt}`}
                                >
                                    <div className="wf-activity-icon">
                                        <Activity size={18} />
                                    </div>

                                    <div className="wf-activity-item-content">
                                        <div className="wf-activity-item-top">
                                            <strong>
                                                {item.user?.name || "Unknown user"}
                                            </strong>

                                            <span className="wf-activity-role">
                                                {item.user?.role || "user"}
                                            </span>
                                        </div>

                                        <p>{item.description}</p>

                                        <div className="wf-activity-meta">
                                            <span>
                                                {formatAction(item.action)}
                                            </span>
                                            <span>
                                                {formatDate(item.createdAt)}
                                            </span>
                                            {item.ipAddress && (
                                                <span>
                                                    IP: {item.ipAddress}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            )}

            {activeTab === "sessions" && (
                <section className="wf-activity-section">
                    <div className="wf-session-stats">
                        <div className="wf-session-stat">
                            <span>Total Sessions</span>
                            <strong>{sessionCounts.total}</strong>
                        </div>
                        <div className="wf-session-stat green">
                            <span>Active</span>
                            <strong>{sessionCounts.active}</strong>
                        </div>
                        <div className="wf-session-stat red">
                            <span>Revoked</span>
                            <strong>{sessionCounts.revoked}</strong>
                        </div>
                        <div className="wf-session-stat orange">
                            <span>Expired</span>
                            <strong>{sessionCounts.expired}</strong>
                        </div>
                    </div>

                    <div className="wf-activity-section-heading">
                        <div>
                            <h2>Login Sessions</h2>
                            <p>
                                Review devices and revoke active sessions.
                            </p>
                        </div>

                        <span className="wf-activity-count">
                            {filteredSessions.length} sessions
                        </span>
                    </div>

                    <div className="wf-activity-filters">
                        <div className="wf-activity-search">
                            <Search size={17} />
                            <input
                                value={sessionSearch}
                                onChange={(event) =>
                                    setSessionSearch(event.target.value)
                                }
                                placeholder="Search user, device or IP..."
                            />
                        </div>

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

                    {loadingSessions ? (
                        <div className="wf-activity-empty">
                            <RefreshCw className="wf-spin" size={24} />
                            <p>Loading sessions...</p>
                        </div>
                    ) : filteredSessions.length === 0 ? (
                        <div className="wf-activity-empty">
                            <ShieldCheck size={32} />
                            <h3>No sessions found</h3>
                            <p>Try changing your search or filters.</p>
                        </div>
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
                                        <div className="wf-session-device-icon">
                                            <DeviceIcon size={23} />
                                        </div>

                                        <div className="wf-session-main">
                                            <div className="wf-session-user-row">
                                                <div>
                                                    <h3>
                                                        {session.user?.name || "Unknown user"}
                                                    </h3>
                                                    <p>
                                                        {session.user?.email || "No email"}
                                                    </p>
                                                </div>

                                                <span
                                                    className={`wf-session-status ${getSessionStatusClass(session.status)}`}
                                                >
                                                    {session.status}
                                                </span>
                                            </div>

                                            <div className="wf-session-details">
                                                <span>
                                                    <User size={14} />
                                                    {session.user?.role || "user"}
                                                </span>
                                                <span>
                                                    <Monitor size={14} />
                                                    {session.deviceInfo || "Device not identified"}
                                                </span>
                                                <span>
                                                    IP: {session.ipAddress || "Unavailable"}
                                                </span>
                                                <span>
                                                    <Clock size={14} />
                                                    Last active: {formatDate(session.lastActivityAt)}
                                                </span>
                                                <span>
                                                    Expires: {formatDate(session.expiresAt)}
                                                </span>
                                            </div>

                                            {session.userAgent && (
                                                <p className="wf-session-user-agent">
                                                    {session.userAgent}
                                                </p>
                                            )}
                                        </div>

                                        {session.status === "active" && (
                                            <button
                                                className="wf-session-revoke"
                                                onClick={() => handleRevoke(session)}
                                                disabled={revokingId === sessionId}
                                            >
                                                <Ban size={15} />
                                                {revokingId === sessionId
                                                    ? "Revoking..."
                                                    : "Revoke"}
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
