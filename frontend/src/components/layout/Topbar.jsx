
import {
    Menu,
    LogOut,
    ChevronDown,
} from "lucide-react";

import NotificationBell from "../notifications/NotificationBell";

function Topbar({
    user,
    role,
    onMenuClick,
    onLogout,
    pageTitle,
    sidebarOpen = false,
}) {
    const displayName =
        user?.name ||
        user?.fullName ||
        user?.email?.split("@")[0] ||
        "User";

    const initials = displayName
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((word) => word[0])
        .join("")
        .toUpperCase();

    return (
        <header className="wf-topbar">
            {/* Left Section */}
            <div className="wf-topbar-left">
                <button
                    type="button"
                    className="wf-menu-button"
                    onClick={onMenuClick}
                    aria-label={
                        sidebarOpen
                            ? "Close navigation"
                            : "Open navigation"
                    }
                    aria-expanded={sidebarOpen}
                    aria-controls="workflow-sidebar"
                >
                    <Menu size={22} />
                </button>

                <div className="wf-page-heading">
                    <span>
                        WORKSPACE / {(role || "employee").toUpperCase()}
                    </span>

                    <h1>{pageTitle || "Dashboard"}</h1>
                </div>
            </div>

            {/* Right Section */}
            <div className="wf-topbar-right">
                <div className="wf-topbar-date">
                    {new Date().toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                    })}
                </div>

                {/* Notifications */}
                <NotificationBell />

                {/* User Profile */}
                <div className="wf-profile">
                    <div className="wf-avatar">
                        {initials || "U"}
                    </div>

                    <div className="wf-profile-details">
                        <strong>{displayName}</strong>

                        <span>
                            {role === "admin"
                                ? "Administrator"
                                : "Employee"}
                        </span>
                    </div>

                    <ChevronDown
                        size={16}
                        className="wf-profile-chevron"
                    />
                </div>

                {/* Logout */}
                <button
                    type="button"
                    className="wf-logout-button"
                    onClick={onLogout}
                    title="Logout"
                    aria-label="Logout"
                >
                    <LogOut size={18} />
                </button>
            </div>
        </header>
    );
}

export default Topbar;
