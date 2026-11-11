
import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
    LayoutDashboard,
    Users,
    FolderKanban,
    ListTodo,
    Bell,
    MessageSquare,
    Settings,
    Menu,
    X,
    LogOut,
    Workflow,
} from "lucide-react";
import { useAuth } from "../context/Authcontext.jsx";

const menuItems = [
    { name: "Dashboard", path: "/admin", icon: LayoutDashboard, end: true },
    { name: "Employees", path: "/admin/employees", icon: Users },
    { name: "Projects", path: "/admin/projects", icon: FolderKanban },
    { name: "Tasks", path: "/admin/tasks", icon: ListTodo },
    { name: "Notifications", path: "/admin/notifications", icon: Bell },
    { name: "Messages", path: "/admin/chat", icon: MessageSquare },
    { name: "Settings", path: "/admin/settings", icon: Settings },
];

export default function AdminLayout() {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = async () => {
        await logout();
        navigate("/login");
    };

    return (
        <div className="min-h-screen bg-slate-100">
            {sidebarOpen && (
                <button
                    aria-label="Close sidebar overlay"
                    onClick={() => setSidebarOpen(false)}
                    className="fixed inset-0 z-40 bg-black/40 lg:hidden"
                />
            )}

            <aside
                className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-slate-950 text-white transition-transform duration-300 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"
                    } lg:translate-x-0`}
            >
                <div className="flex h-20 items-center gap-3 border-b border-white/10 px-6">
                    <div className="rounded-xl bg-blue-600 p-2">
                        <Workflow size={23} />
                    </div>
                    <span className="text-xl font-bold">WorkFlow</span>
                    <button
                        className="ml-auto lg:hidden"
                        onClick={() => setSidebarOpen(false)}
                        aria-label="Close sidebar"
                    >
                        <X size={21} />
                    </button>
                </div>

                <div className="px-5 py-6">
                    <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-500">
                        Workspace
                    </p>

                    <nav className="space-y-2">
                        {menuItems.map((item) => {
                            const Icon = item.icon;

                            return (
                                <NavLink
                                    key={item.name}
                                    to={item.path}
                                    end={item.end}
                                    onClick={() => setSidebarOpen(false)}
                                    className={({ isActive }) =>
                                        `flex items-center gap-3 rounded-xl px-4 py-3 text-sm transition ${isActive
                                            ? "bg-blue-600 text-white"
                                            : "text-slate-400 hover:bg-white/10 hover:text-white"
                                        }`
                                    }
                                >
                                    <Icon size={19} />
                                    {item.name}
                                </NavLink>
                            );
                        })}
                    </nav>
                </div>

                <div className="mt-auto border-t border-white/10 p-5">
                    <div className="mb-4 flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 font-bold">
                            {user?.name?.charAt(0)?.toUpperCase() || "A"}
                        </div>
                        <div className="min-w-0">
                            <p className="truncate text-sm font-semibold">
                                {user?.name || "Administrator"}
                            </p>
                            <p className="text-xs text-slate-400">Administrator</p>
                        </div>
                    </div>

                    <button
                        onClick={handleLogout}
                        className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm text-slate-400 hover:bg-red-500/10 hover:text-red-400"
                    >
                        <LogOut size={18} />
                        Logout
                    </button>
                </div>
            </aside>

            <div className="min-h-screen lg:ml-64">
                <header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-slate-200 bg-white px-5 sm:px-8">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => setSidebarOpen(true)}
                            className="rounded-lg p-2 hover:bg-slate-100 lg:hidden"
                            aria-label="Open sidebar"
                        >
                            <Menu size={23} />
                        </button>
                        <div>
                            <h1 className="text-lg font-bold text-slate-900">
                                Admin Workspace
                            </h1>
                            <p className="text-xs text-slate-500">
                                Manage your organization
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="hidden text-right sm:block">
                            <p className="text-sm font-semibold">{user?.name || "Admin"}</p>
                            <p className="text-xs capitalize text-slate-500">
                                {user?.role || "Administrator"}
                            </p>
                        </div>
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-700">
                            {user?.name?.charAt(0)?.toUpperCase() || "A"}
                        </div>
                    </div>
                </header>

                <main className="p-5 sm:p-8">
                    <Outlet />
                </main>
            </div>
        </div>
    );
}
