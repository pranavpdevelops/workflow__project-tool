
import { useEffect, useMemo, useState } from "react";
import {
    FolderKanban,
    Search,
    RefreshCw,
    CalendarDays,
    Users,
    Clock,
    CheckCircle2,
    CircleDot,
    X,
} from "lucide-react";

import api from "../../services/api";
import Alert from "../../components/common/Alert";
import "./MyProjects.css";

const statusOptions = [
    "all",
    "planning",
    "active",
    "on-hold",
    "completed",
    "cancelled",
];

const getStatusLabel = (status) => {
    const labels = {
        planning: "Planning",
        active: "Active",
        "on-hold": "On Hold",
        completed: "Completed",
        cancelled: "Cancelled",
    };

    return labels[status] || status || "Unknown";
};

const getPriorityLabel = (priority) => {
    return priority
        ? priority.charAt(0).toUpperCase() + priority.slice(1)
        : "Medium";
};

const formatDate = (date) => {
    if (!date) return "Not specified";

    return new Date(date).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
};

const getDaysRemaining = (endDate) => {
    if (!endDate) return null;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const deadline = new Date(endDate);
    deadline.setHours(0, 0, 0, 0);

    return Math.ceil((deadline - today) / (1000 * 60 * 60 * 24));
};

function MyProjects() {
    const [projects, setProjects] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [selectedProject, setSelectedProject] = useState(null);

    // Center popup alert
    const [alertConfig, setAlertConfig] = useState(null);

    const closeAlert = () => {
        setAlertConfig(null);
    };

    const fetchProjects = async () => {
        try {
            setLoading(true);

            const response = await api.get(
                "/employee/projects/my-projects"
            );

            const data = response.data;

            const projectList =
                data.projects ||
                data.data?.projects ||
                [];

            setProjects(Array.isArray(projectList) ? projectList : []);
        } catch (err) {
            console.error("Employee projects error:", err);

            setAlertConfig({
                type: "error",
                title: "Unable to Load Projects",
                message:
                    err.response?.data?.message ||
                    "Unable to load your projects. Please try again.",
            });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchProjects();
    }, []);

    const filteredProjects = useMemo(() => {
        return projects.filter((project) => {
            const searchText = search.toLowerCase();

            const matchesSearch =
                project.name?.toLowerCase().includes(searchText) ||
                project.projectCode?.toLowerCase().includes(searchText) ||
                project.description?.toLowerCase().includes(searchText);

            const matchesStatus =
                statusFilter === "all" ||
                project.status === statusFilter;

            return matchesSearch && matchesStatus;
        });
    }, [projects, search, statusFilter]);

    const stats = useMemo(() => {
        return {
            total: projects.length,
            active: projects.filter((p) => p.status === "active").length,
            completed: projects.filter((p) => p.status === "completed").length,
            planning: projects.filter((p) => p.status === "planning").length,
        };
    }, [projects]);

    const getProgress = (progress) => {
        const value = Number(progress) || 0;
        return Math.min(100, Math.max(0, value));
    };

    const getDeadlineText = (endDate) => {
        const days = getDaysRemaining(endDate);

        if (days === null) return "No deadline";
        if (days < 0) return `${Math.abs(days)} days overdue`;
        if (days === 0) return "Due today";
        if (days === 1) return "1 day remaining";

        return `${days} days remaining`;
    };

    if (loading) {
        return (
            <div className="employee-projects-loading">
                <RefreshCw className="loading-spin" size={28} />
                <p>Loading your projects...</p>
            </div>
        );
    }

    return (
        <div className="employee-projects-page">

            {/* Center Alert Popup */}
            <Alert
                show={Boolean(alertConfig)}
                type={alertConfig?.type}
                title={alertConfig?.title}
                message={alertConfig?.message}
                onClose={closeAlert}
            />

            <div className="employee-projects-heading">
                <div>
                    <span className="employee-projects-eyebrow">
                        EMPLOYEE WORKSPACE
                    </span>
                    <h1>My Projects</h1>
                    <p>
                        View and track all projects assigned to you.
                    </p>
                </div>

                <button
                    type="button"
                    className="employee-projects-refresh"
                    onClick={fetchProjects}
                    disabled={loading}
                >
                    <RefreshCw size={17} />
                    Refresh
                </button>
            </div>

            <div className="employee-projects-stats">
                <div className="employee-project-stat">
                    <div className="project-stat-icon blue">
                        <FolderKanban size={21} />
                    </div>
                    <div>
                        <span>Total Projects</span>
                        <strong>{stats.total}</strong>
                    </div>
                </div>

                <div className="employee-project-stat">
                    <div className="project-stat-icon green">
                        <CircleDot size={21} />
                    </div>
                    <div>
                        <span>Active Projects</span>
                        <strong>{stats.active}</strong>
                    </div>
                </div>

                <div className="employee-project-stat">
                    <div className="project-stat-icon purple">
                        <CheckCircle2 size={21} />
                    </div>
                    <div>
                        <span>Completed</span>
                        <strong>{stats.completed}</strong>
                    </div>
                </div>

                <div className="employee-project-stat">
                    <div className="project-stat-icon orange">
                        <Clock size={21} />
                    </div>
                    <div>
                        <span>Planning</span>
                        <strong>{stats.planning}</strong>
                    </div>
                </div>
            </div>

            <div className="employee-projects-toolbar">
                <div className="employee-projects-search">
                    <Search size={18} />
                    <input
                        type="text"
                        placeholder="Search projects..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                    {search && (
                        <button
                            type="button"
                            onClick={() => setSearch("")}
                            aria-label="Clear search"
                        >
                            <X size={16} />
                        </button>
                    )}
                </div>

                <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                >
                    {statusOptions.map((status) => (
                        <option key={status} value={status}>
                            {status === "all"
                                ? "All Statuses"
                                : getStatusLabel(status)}
                        </option>
                    ))}
                </select>
            </div>

            <div className="employee-projects-results">
                <h2>Assigned Projects</h2>
                <span>{filteredProjects.length} projects found</span>
            </div>

            {filteredProjects.length === 0 ? (
                <div className="employee-projects-empty">
                    <div className="project-empty-icon">
                        <FolderKanban size={32} />
                    </div>

                    <h3>
                        {projects.length === 0
                            ? "No projects assigned yet"
                            : "No matching projects found"}
                    </h3>

                    <p>
                        {projects.length === 0
                            ? "Your assigned projects will appear here when the Admin adds you to a project."
                            : "Try changing your search or status filter."}
                    </p>

                    {(search || statusFilter !== "all") && (
                        <button
                            type="button"
                            onClick={() => {
                                setSearch("");
                                setStatusFilter("all");
                            }}
                        >
                            Clear filters
                        </button>
                    )}
                </div>
            ) : (
                <div className="employee-projects-grid">
                    {filteredProjects.map((project) => {
                        const progress = getProgress(project.progress);
                        const teamMembers = Array.isArray(project.teamMembers)
                            ? project.teamMembers
                            : [];

                        return (
                            <article
                                className="employee-project-card"
                                key={project._id}
                            >
                                <div className="employee-project-card-top">
                                    <div className="employee-project-card-icon">
                                        <FolderKanban size={22} />
                                    </div>

                                    <span
                                        className={`project-status-badge ${project.status}`}
                                    >
                                        {getStatusLabel(project.status)}
                                    </span>
                                </div>

                                <div className="employee-project-title">
                                    <span>{project.projectCode}</span>
                                    <h3>{project.name}</h3>
                                    <p>
                                        {project.description ||
                                            "No project description available."}
                                    </p>
                                </div>

                                <div className="employee-project-priority">
                                    <span>Priority</span>
                                    <strong className={`priority-${project.priority}`}>
                                        {getPriorityLabel(project.priority)}
                                    </strong>
                                </div>

                                <div className="employee-project-progress">
                                    <div className="project-progress-heading">
                                        <span>Project Progress</span>
                                        <strong>{progress}%</strong>
                                    </div>

                                    <div className="project-progress-track">
                                        <div
                                            className="project-progress-fill"
                                            style={{ width: `${progress}%` }}
                                        />
                                    </div>
                                </div>

                                <div className="employee-project-details">
                                    <div>
                                        <CalendarDays size={16} />
                                        <span>
                                            Deadline: {formatDate(project.endDate)}
                                        </span>
                                    </div>

                                    <div>
                                        <Clock size={16} />
                                        <span>
                                            {getDeadlineText(project.endDate)}
                                        </span>
                                    </div>

                                    <div>
                                        <Users size={16} />
                                        <span>
                                            {teamMembers.length} team members
                                        </span>
                                    </div>
                                </div>

                                <div className="employee-project-card-footer">
                                    <div className="project-manager-info">
                                        <span>Project Manager</span>
                                        <strong>
                                            {project.manager?.name || "Not assigned"}
                                        </strong>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => setSelectedProject(project)}
                                    >
                                        View Details
                                    </button>
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}

            {selectedProject && (
                <div
                    className="employee-project-modal-overlay"
                    onClick={() => setSelectedProject(null)}
                >
                    <div
                        className="employee-project-modal"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="employee-project-modal-header">
                            <div>
                                <span>{selectedProject.projectCode}</span>
                                <h2>{selectedProject.name}</h2>
                            </div>

                            <button
                                type="button"
                                onClick={() => setSelectedProject(null)}
                                aria-label="Close project details"
                            >
                                <X size={21} />
                            </button>
                        </div>

                        <div className="employee-project-modal-body">
                            <h3>Project Description</h3>
                            <p>
                                {selectedProject.description ||
                                    "No description available."}
                            </p>

                            <div className="project-modal-info-grid">
                                <div>
                                    <span>Status</span>
                                    <strong>
                                        {getStatusLabel(selectedProject.status)}
                                    </strong>
                                </div>

                                <div>
                                    <span>Priority</span>
                                    <strong>
                                        {getPriorityLabel(selectedProject.priority)}
                                    </strong>
                                </div>

                                <div>
                                    <span>Start Date</span>
                                    <strong>
                                        {formatDate(selectedProject.startDate)}
                                    </strong>
                                </div>

                                <div>
                                    <span>End Date</span>
                                    <strong>
                                        {formatDate(selectedProject.endDate)}
                                    </strong>
                                </div>

                                <div>
                                    <span>Project Manager</span>
                                    <strong>
                                        {selectedProject.manager?.name || "Not assigned"}
                                    </strong>
                                </div>

                                <div>
                                    <span>Progress</span>
                                    <strong>
                                        {getProgress(selectedProject.progress)}%
                                    </strong>
                                </div>
                            </div>

                            <h3>Team Members</h3>

                            {selectedProject.teamMembers?.length > 0 ? (
                                <div className="project-team-list">
                                    {selectedProject.teamMembers.map((member) => (
                                        <div key={member._id}>
                                            <div className="project-team-avatar">
                                                {member.name?.charAt(0)?.toUpperCase() || "U"}
                                            </div>
                                            <div>
                                                <strong>{member.name}</strong>
                                                <span>{member.email}</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p>No team members listed.</p>
                            )}
                        </div>

                        <div className="employee-project-modal-footer">
                            <button
                                type="button"
                                onClick={() => setSelectedProject(null)}
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default MyProjects;
