
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { io } from "socket.io-client";

import {
    Bell,
    CheckCheck,
    Trash2,
    X,
    ClipboardList,
    FolderKanban,
    Bug,
    Info,
    UserRoundCheck,
} from "lucide-react";

import api from "../../services/api";
import { useAuth } from "../../context/Authcontext";
import "./NotificationBell.css";

// ========================================
// NOTIFICATION ICON
// ========================================

function getNotificationIcon(type) {
    if (type?.includes("task")) return ClipboardList;
    if (type?.includes("project")) return FolderKanban;
    if (type?.includes("bug")) return Bug;
    if (type === "employee-login") return UserRoundCheck;

    return Info;
}

// ========================================
// FORMAT NOTIFICATION DATE
// ========================================

function formatNotificationDate(date) {
    if (!date) return "";

    const notificationDate = new Date(date);

    if (Number.isNaN(notificationDate.getTime())) return "";

    return notificationDate.toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
    });
}

// ========================================
// SOCKET URL
// ========================================

function getSocketUrl() {
    const apiUrl =
        import.meta.env.VITE_API_URL ||
        "http://localhost:5000/api";

    return apiUrl.replace(/\/api\/?$/, "");
}

// ========================================
// NOTIFICATION DESTINATION
// ========================================

function getNotificationDestination(notification, user) {
    const role = user?.role?.toLowerCase();
    const type = notification.type?.toLowerCase() || "";
    const originalLink = notification.link?.toLowerCase() || "";

    if (type === "employee-login" && role === "admin") {
        return "/admin/activity-logs";
    }

    if (type.includes("task")) {
        if (role === "admin") return "/admin/tasks";
        if (role === "employee") return "/employee/tasks";
    }

    if (type.includes("bug")) {
        if (role === "admin") return "/admin/bugs";

        if (role === "employee") {
            if (
                originalLink.includes("assigned-bugs") ||
                originalLink.includes("/employee/bugs/assigned")
            ) {
                return "/employee/assigned-bugs";
            }

            return "/employee/bugs";
        }
    }

    if (type.includes("project")) {
        if (role === "admin") return "/admin/projects";
        if (role === "employee") return "/employee";
    }

    if (notification.link) {
        return notification.link;
    }

    return null;
}

// ========================================
// NOTIFICATION BELL COMPONENT
// ========================================

function NotificationBell() {
    const navigate = useNavigate();
    const { user } = useAuth();

    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [isOpen, setIsOpen] = useState(false);
    const [error, setError] = useState("");

    const previousBodyOverflow = useRef("");
    const previousHtmlOverflow = useRef("");

    const notificationsRequestRef = useRef(null);
    const unreadCountRequestRef = useRef(null);

    const seenNotificationIds = useRef(new Set());

    // ========================================
    // FETCH NOTIFICATIONS
    // ========================================

    const fetchNotifications = useCallback(async () => {
        if (notificationsRequestRef.current) {
            return notificationsRequestRef.current;
        }

        notificationsRequestRef.current = (async () => {
            try {
                const response = await api.get("/notifications");

                const data = response.data;
                const fetchedNotifications = data.notifications || [];

                seenNotificationIds.current = new Set(
                    fetchedNotifications.map((item) => item._id)
                );

                setNotifications(fetchedNotifications);
                setUnreadCount(data.unreadCount || 0);
                setError("");

            } catch (err) {
                console.error("Notification fetch error:", err);

                if (err.response?.status === 429) {
                    setError("Too many requests. Please try again shortly.");
                } else {
                    setError("Unable to load notifications.");
                }

            } finally {
                notificationsRequestRef.current = null;
            }
        })();

        return notificationsRequestRef.current;
    }, []);

    // ========================================
    // FETCH UNREAD COUNT
    // ========================================

    const fetchUnreadCount = useCallback(async () => {
        if (unreadCountRequestRef.current) {
            return unreadCountRequestRef.current;
        }

        unreadCountRequestRef.current = (async () => {
            try {
                const response = await api.get(
                    "/notifications/unread-count"
                );

                setUnreadCount(response.data.unreadCount || 0);

            } catch (err) {
                if (err.response?.status === 429) {
                    console.warn("Notification API rate limit reached.");
                } else {
                    console.error("Unread count error:", err);
                }

            } finally {
                unreadCountRequestRef.current = null;
            }
        })();

        return unreadCountRequestRef.current;
    }, []);

    // ========================================
    // LOCK BACKGROUND SCROLLING
    // ========================================

    useEffect(() => {
        if (!isOpen) return;

        previousBodyOverflow.current =
            document.body.style.overflow;

        previousHtmlOverflow.current =
            document.documentElement.style.overflow;

        document.body.style.overflow = "hidden";
        document.documentElement.style.overflow = "hidden";

        return () => {
            document.body.style.overflow =
                previousBodyOverflow.current;

            document.documentElement.style.overflow =
                previousHtmlOverflow.current;
        };
    }, [isOpen]);

    // ========================================
    // INITIAL NOTIFICATION LOADING
    // ========================================

    useEffect(() => {
        fetchNotifications();
    }, [fetchNotifications]);

    // ========================================
    // SOCKET.IO REAL-TIME NOTIFICATIONS
    // ========================================

    useEffect(() => {
        const token = localStorage.getItem("workflow_token");

        if (!token) {
            console.warn(
                "Notification socket not started: No authentication token."
            );
            return;
        }

        const socketUrl = getSocketUrl();

        console.log("Connecting notification socket:", socketUrl);

        const socket = io(socketUrl, {
            auth: {
                token,
            },

            // Try HTTP polling first, then upgrade to WebSocket.
            transports: ["polling", "websocket"],
            upgrade: true,

            reconnection: true,
            reconnectionAttempts: 10,
            reconnectionDelay: 1000,
            reconnectionDelayMax: 5000,
            timeout: 20000,
        });

        // Successful connection
        socket.on("connect", () => {
            console.log(
                "Notification socket connected:",
                socket.id
            );

            console.log(
                "Socket transport:",
                socket.io.engine.transport.name
            );
        });

        // Transport upgrade
        socket.io.engine?.on("upgrade", (transport) => {
            console.log(
                "Socket transport upgraded:",
                transport.name
            );
        });

        // Receive new notification
        socket.on("new_notification", (notification) => {
            if (!notification?._id) return;

            if (
                seenNotificationIds.current.has(notification._id)
            ) {
                return;
            }

            seenNotificationIds.current.add(notification._id);

            setNotifications((previous) => [
                notification,
                ...previous,
            ].slice(0, 100));

            if (!notification.isRead) {
                setUnreadCount((previous) => previous + 1);
            }
        });

        // Connection errors
        socket.on("connect_error", (err) => {
            console.error(
                "Notification socket connection error:",
                {
                    message: err.message,
                    description: err.description,
                    context: err.context,
                }
            );
        });

        // Disconnection
        socket.on("disconnect", (reason) => {
            console.log(
                "Notification socket disconnected:",
                reason
            );
        });

        // Cleanup
        return () => {
            socket.removeAllListeners();
            socket.disconnect();
        };
    }, []);

    // ========================================
    // FALLBACK REFRESH EVERY 60 SECONDS
    // ========================================

    useEffect(() => {
        const interval = setInterval(() => {
            fetchUnreadCount();

            if (isOpen) {
                fetchNotifications();
            }
        }, 60000);

        return () => clearInterval(interval);
    }, [fetchNotifications, fetchUnreadCount, isOpen]);

    // ========================================
    // TOGGLE NOTIFICATION DROPDOWN
    // ========================================

    const toggleDropdown = () => {
        const nextState = !isOpen;

        setIsOpen(nextState);

        if (nextState) {
            fetchNotifications();
        }
    };

    // ========================================
    // MARK ONE NOTIFICATION AS READ
    // ========================================

    const handleMarkAsRead = async (notification) => {
        if (notification.isRead) return true;

        try {
            await api.patch(
                `/notifications/${notification._id}/read`
            );

            setNotifications((previous) =>
                previous.map((item) =>
                    item._id === notification._id
                        ? { ...item, isRead: true }
                        : item
                )
            );

            setUnreadCount((previous) =>
                Math.max(0, previous - 1)
            );

            return true;

        } catch (err) {
            console.error("Mark notification read error:", err);

            setError("Unable to update notification.");

            return false;
        }
    };

    // ========================================
    // MARK ALL NOTIFICATIONS AS READ
    // ========================================

    const handleMarkAllAsRead = async () => {
        try {
            await api.patch("/notifications/read-all");

            setNotifications((previous) =>
                previous.map((item) => ({
                    ...item,
                    isRead: true,
                }))
            );

            setUnreadCount(0);
            setError("");

        } catch (err) {
            console.error("Mark all read error:", err);

            setError("Unable to update notifications.");
        }
    };

    // ========================================
    // DELETE NOTIFICATION
    // ========================================

    const handleDelete = async (id) => {
        try {
            await api.delete(`/notifications/${id}`);

            const deletedNotification = notifications.find(
                (item) => item._id === id
            );

            setNotifications((previous) =>
                previous.filter((item) => item._id !== id)
            );

            seenNotificationIds.current.delete(id);

            if (deletedNotification && !deletedNotification.isRead) {
                setUnreadCount((previous) =>
                    Math.max(0, previous - 1)
                );
            }

            setError("");

        } catch (err) {
            console.error("Delete notification error:", err);

            setError("Unable to delete notification.");
        }
    };

    // ========================================
    // OPEN NOTIFICATION
    // ========================================

    const handleNotificationClick = async (notification) => {
        await handleMarkAsRead(notification);

        setIsOpen(false);

        const destination = getNotificationDestination(
            notification,
            user
        );

        if (destination) {
            navigate(destination);
        }
    };

    // ========================================
    // UI
    // ========================================

    return (
        <div className="notification-wrapper">

            {/* Notification Bell */}
            <button
                type="button"
                className="notification-bell-button"
                onClick={toggleDropdown}
                aria-label="Notifications"
                aria-expanded={isOpen}
            >
                <Bell size={21} />

                {unreadCount > 0 && (
                    <span className="notification-badge">
                        {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                )}
            </button>

            {/* Notification Dropdown */}
            {isOpen && (
                <div className="notification-dropdown">

                    {/* Header */}
                    <div className="notification-header">
                        <div>
                            <h3>Notifications</h3>

                            <p>
                                {unreadCount} unread notification
                                {unreadCount !== 1 ? "s" : ""}
                            </p>
                        </div>

                        <button
                            type="button"
                            className="notification-close"
                            onClick={() => setIsOpen(false)}
                            aria-label="Close notifications"
                        >
                            <X size={19} />
                        </button>
                    </div>

                    {/* Mark All Read */}
                    {unreadCount > 0 && (
                        <button
                            type="button"
                            className="notification-read-all"
                            onClick={handleMarkAllAsRead}
                        >
                            <CheckCheck size={16} />
                            Mark all as read
                        </button>
                    )}

                    {/* Notification List */}
                    <div
                        className="notification-list"
                        data-lenis-prevent
                    >
                        {error ? (
                            <div className="notification-error">
                                {error}
                            </div>
                        ) : notifications.length === 0 ? (
                            <div className="notification-empty">
                                <Bell size={30} />

                                <strong>
                                    No notifications yet
                                </strong>

                                <span>
                                    You're all caught up!
                                </span>
                            </div>
                        ) : (
                            notifications.map((notification) => {
                                const Icon = getNotificationIcon(
                                    notification.type
                                );

                                return (
                                    <div
                                        key={notification._id}
                                        className={`notification-item ${notification.isRead
                                                ? "is-read"
                                                : "is-unread"
                                            }`}
                                    >
                                        <button
                                            type="button"
                                            className="notification-content"
                                            onClick={() =>
                                                handleNotificationClick(
                                                    notification
                                                )
                                            }
                                        >
                                            <span className="notification-icon">
                                                <Icon size={19} />
                                            </span>

                                            <span className="notification-text">
                                                <strong>
                                                    {notification.title}
                                                </strong>

                                                <span>
                                                    {notification.message}
                                                </span>

                                                <small>
                                                    {formatNotificationDate(
                                                        notification.createdAt
                                                    )}
                                                </small>
                                            </span>

                                            {!notification.isRead && (
                                                <span className="notification-unread-dot" />
                                            )}
                                        </button>

                                        <button
                                            type="button"
                                            className="notification-delete"
                                            onClick={() =>
                                                handleDelete(
                                                    notification._id
                                                )
                                            }
                                            aria-label="Delete notification"
                                        >
                                            <Trash2 size={15} />
                                        </button>
                                    </div>
                                );
                            })
                        )}
                    </div>

                    {/* Footer */}
                    <div className="notification-footer">
                        Showing latest {notifications.length} notifications
                    </div>
                </div>
            )}
        </div>
    );
}

export default NotificationBell;
