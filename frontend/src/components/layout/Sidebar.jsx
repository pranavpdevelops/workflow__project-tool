
import { NavLink } from "react-router-dom";
import {
    LayoutDashboard,
    Users,
    FolderKanban,
    ClipboardList,
    Bug,
    MessageSquare,
    BarChart3,
    Settings,
    BriefcaseBusiness,
    X,
    Sparkles,
    ShieldCheck, Bot,
    BugPlay
} from "lucide-react";

const adminMenu = [
    { name: "Dashboard", path: "/admin", icon: LayoutDashboard },
    { name: "Employees", path: "/admin/employees", icon: Users },
    { name: "Projects", path: "/admin/projects", icon: FolderKanban },
    { name: "Tasks", path: "/admin/tasks", icon: ClipboardList },
    { name: "Bug Reports", path: "/admin/bugs", icon: Bug },
    { name: "Messages", path: "/admin/chat", icon: MessageSquare },
    { name: "Activity & Sessions", path: "/admin/activity-logs", icon: ShieldCheck },
    { name: "AI Assistant", path: "/admin/ai-assistant", icon: Bot },
];

const employeeMenu = [
    { name: "Dashboard", path: "/employee", icon: LayoutDashboard },
    { name: "My Projects", path: "/employee/projects", icon: FolderKanban },
    { name: "My Tasks", path: "/employee/tasks", icon: ClipboardList },
    { name: "Bug Reports", path: "/employee/bugs", icon: Bug },
    { name: "Assigned Bugs", path: "/employee/assigned-bugs", icon: BugPlay },
    { name: "Messages", path: "/employee/chat", icon: MessageSquare },
    { name: "AI Assistant", path: "/employee/ai-assistant", icon: Bot },
];

function Sidebar({ role, open, onClose }) {
    const isAdmin = role === "admin";
    const menuItems = isAdmin ? adminMenu : employeeMenu;

    return (
        <aside
            id="workflow-sidebar"
            className={`wf-sidebar ${open ? "wf-sidebar-open" : ""}`}
            aria-label="Main navigation"
        >
            <div className="wf-sidebar-header">
                <div className="wf-brand-icon">
                    <BriefcaseBusiness size={23} />
                </div>

                <div className="wf-brand-text">
                    <h2>WorkFlow</h2>
                    <span>WORKSPACE</span>
                </div>

                <button
                    type="button"
                    className="wf-mobile-close"
                    onClick={onClose}
                    aria-label="Close sidebar"
                >
                    <X size={20} />
                </button>
            </div>

            <div className="wf-sidebar-scroll" data-lenis-prevent>
                <div className="wf-workspace-card">
                    <div className="wf-workspace-symbol">
                        <Sparkles size={17} />
                    </div>

                    <div>
                        <p>My Workspace</p>
                        <span>
                            {isAdmin ? "Administrator" : "Employee"} account
                        </span>
                    </div>
                </div>

                <div className="wf-sidebar-section">
                    <p className="wf-sidebar-label">WORKSPACE</p>

                    <nav className="wf-sidebar-nav">
                        {menuItems.map((item) => {
                            const Icon = item.icon;

                            return (
                                <NavLink
                                    key={item.path}
                                    to={item.path}
                                    end={
                                        item.path === "/admin" ||
                                        item.path === "/employee"
                                    }
                                    onClick={onClose}
                                    className={({ isActive }) =>
                                        `wf-nav-link ${isActive ? "active" : ""}`
                                    }
                                >
                                    <Icon size={19} strokeWidth={1.9} />
                                    <span>{item.name}</span>

                                    {item.name === "Dashboard" && (
                                        <span className="wf-nav-indicator" />
                                    )}
                                </NavLink>
                            );
                        })}
                    </nav>
                </div>

                <div className="wf-sidebar-bottom">
                    <div className="wf-sidebar-help">
                        <div className="wf-help-icon">
                            <Sparkles size={18} />
                        </div>

                        <div>
                            <strong>Work smarter</strong>
                            <p>Your workspace, organized.</p>
                        </div>
                    </div>

                    <NavLink
                        to={
                            isAdmin
                                ? "/admin/settings"
                                : "/employee/settings"
                        }
                        onClick={onClose}
                        className="wf-nav-link wf-settings-link"
                    >
                        <Settings size={19} />
                        <span>Settings</span>
                    </NavLink>

                    <div className="wf-sidebar-footer">
                        <span className="wf-status-dot" />
                        All systems operational
                    </div>
                </div>
            </div>
        </aside>
    );
}

export default Sidebar;
