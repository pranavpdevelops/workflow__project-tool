
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";

import {
    Plus,
    Search,
    FolderKanban,
    Users,
    CalendarDays,
    Pencil,
    Trash2,
    X,
    Clock,
    CheckCircle2,
    AlertCircle,
    Loader2,
    Filter,
    Flag,
} from "lucide-react";

import api from "../../services/api";
import { useAuth } from "../../context/Authcontext";
import Alert from "../../components/common/Alert";
import "./Projects.css";

const initialForm = {
    name: "",
    description: "",
    projectCode: "",
    startDate: "",
    endDate: "",
    status: "planning",
    priority: "medium",
    teamMembers: [],
};

const statusOptions = [
    { value: "planning", label: "Planning" },
    { value: "active", label: "Active" },
    { value: "on-hold", label: "On Hold" },
    { value: "completed", label: "Completed" },
    { value: "cancelled", label: "Cancelled" },
];

const priorityOptions = [
    { value: "low", label: "Low" },
    { value: "medium", label: "Medium" },
    { value: "high", label: "High" },
    { value: "critical", label: "Critical" },
];

const getId = (value) => {
    if (!value) return "";
    if (typeof value === "string") return value;
    return value._id || value.id || "";
};

const getArray = (response, key) => {
    const data = response?.data;

    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.[key])) return data[key];
    if (Array.isArray(data?.data)) return data.data;
    if (Array.isArray(data?.data?.[key])) return data.data[key];
    if (Array.isArray(data?.[key]?.data)) return data[key].data;

    return [];
};

const getErrorMessage = (error) =>
    error?.response?.data?.message ||
    error?.response?.data?.error ||
    error?.message ||
    "Something went wrong. Please try again.";

const formatDate = (date) => {
    if (!date) return "Not set";

    return new Date(date).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

const statusStyles = {
    planning: "bg-blue-50 text-blue-700",
    active: "bg-emerald-50 text-emerald-700",
    "on-hold": "bg-amber-50 text-amber-700",
    completed: "bg-violet-50 text-violet-700",
    cancelled: "bg-rose-50 text-rose-700",
};

const priorityStyles = {
    low: "bg-slate-100 text-slate-600",
    medium: "bg-blue-50 text-blue-700",
    high: "bg-orange-50 text-orange-700",
    critical: "bg-rose-50 text-rose-700",
};

export default function Projects() {
    const { user } = useAuth();
    const currentAdminId = getId(user);

    const [projects, setProjects] = useState([]);
    const [employees, setEmployees] = useState([]);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");

    const [showModal, setShowModal] = useState(false);
    const [editingProject, setEditingProject] = useState(null);
    const [formData, setFormData] = useState(initialForm);

    // Center-screen Alert state
    const [alertConfig, setAlertConfig] = useState(null);

    // Fetch projects and employees
    const fetchData = async () => {
        setLoading(true);
        setError("");

        try {
            const [projectResponse, employeeResponse] =
                await Promise.all([
                    api.get("/projects"),
                    api.get("/employees"),
                ]);

            setProjects(getArray(projectResponse, "projects"));
            setEmployees(getArray(employeeResponse, "employees"));
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    // Prevent background Lenis scrolling while modal is open.
    useEffect(() => {
        if (!showModal) return;

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const handleEscape = (event) => {
            if (event.key === "Escape" && !saving) {
                closeModal();
            }
        };

        document.addEventListener("keydown", handleEscape);

        return () => {
            document.body.style.overflow = previousOverflow;
            document.removeEventListener("keydown", handleEscape);
        };
    }, [showModal, saving]);

    // Search and filter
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

    // Statistics
    const totalProjects = projects.length;

    const activeProjects = projects.filter(
        (project) => project.status === "active"
    ).length;

    const completedProjects = projects.filter(
        (project) => project.status === "completed"
    ).length;

    const planningProjects = projects.filter(
        (project) => project.status === "planning"
    ).length;

    // Create modal
    const openCreateModal = () => {
        setEditingProject(null);
        setFormData(initialForm);
        setError("");
        setSuccess("");
        setShowModal(true);
    };

    // Edit modal
    const openEditModal = (project) => {
        setEditingProject(project);

        setFormData({
            name: project.name || "",
            description: project.description || "",
            projectCode: project.projectCode || "",
            startDate: project.startDate
                ? new Date(project.startDate).toISOString().split("T")[0]
                : "",
            endDate: project.endDate
                ? new Date(project.endDate).toISOString().split("T")[0]
                : "",
            status: project.status || "planning",
            priority: project.priority || "medium",
            teamMembers: Array.isArray(project.teamMembers)
                ? project.teamMembers.map((member) => getId(member))
                : [],
        });

        setError("");
        setSuccess("");
        setShowModal(true);
    };

    // Close modal
    const closeModal = () => {
        if (saving) return;

        setShowModal(false);
        setEditingProject(null);
        setFormData(initialForm);
        setError("");
    };

    // Form input
    const handleChange = (event) => {
        const { name, value } = event.target;

        setFormData((previous) => ({
            ...previous,
            [name]: value,
        }));
    };

    // Team member selection
    const handleTeamMemberChange = (employeeId) => {
        setFormData((previous) => {
            const alreadySelected =
                previous.teamMembers.includes(employeeId);

            return {
                ...previous,
                teamMembers: alreadySelected
                    ? previous.teamMembers.filter(
                        (id) => id !== employeeId
                    )
                    : [...previous.teamMembers, employeeId],
            };
        });
    };

    // Create or update
    const handleSubmit = async (event) => {
        event.preventDefault();

        setError("");
        setSuccess("");

        if (!formData.name.trim()) {
            setError("Please enter a project name.");
            return;
        }

        if (!formData.description.trim()) {
            setError("Please enter a project description.");
            return;
        }

        if (!formData.projectCode.trim()) {
            setError("Please enter a project code.");
            return;
        }

        if (!formData.startDate || !formData.endDate) {
            setError("Please select project start and end dates.");
            return;
        }

        if (
            new Date(formData.endDate) <
            new Date(formData.startDate)
        ) {
            setError("End date cannot be before start date.");
            return;
        }

        if (!currentAdminId) {
            setError("Admin information is missing. Please log in again.");
            return;
        }

        const payload = {
            name: formData.name.trim(),
            description: formData.description.trim(),
            projectCode: formData.projectCode.trim().toUpperCase(),
            startDate: formData.startDate,
            endDate: formData.endDate,
            status: formData.status,
            priority: formData.priority,
            manager: editingProject
                ? getId(editingProject.manager) || currentAdminId
                : currentAdminId,
            teamMembers: formData.teamMembers,
        };

        setSaving(true);

        try {
            if (editingProject) {
                await api.put(
                    `/projects/${editingProject._id}`,
                    payload
                );

                setSuccess("Project updated successfully.");
            } else {
                await api.post("/projects", payload);
                setSuccess("Project created successfully.");
            }

            setShowModal(false);
            setEditingProject(null);
            setFormData(initialForm);

            await fetchData();
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setSaving(false);
        }
    };

    // Show delete confirmation
    const handleDelete = (project) => {
        setAlertConfig({
            type: "warning",
            title: "Delete Project?",
            message: `Are you sure you want to delete "${project.name}"? This action cannot be undone.`,
            confirmText: "Delete Project",
            onConfirm: () => performDelete(project),
        });
    };

    // Perform project deletion
    const performDelete = async (project) => {
        setAlertConfig(null);
        setError("");
        setSuccess("");

        try {
            await api.delete(`/projects/${project._id}`);

            setProjects((previous) =>
                previous.filter((item) => item._id !== project._id)
            );

            setAlertConfig({
                type: "success",
                title: "Project Deleted",
                message: `"${project.name}" was deleted successfully.`,
            });
        } catch (err) {
            setAlertConfig({
                type: "error",
                title: "Delete Failed",
                message: getErrorMessage(err),
            });
        }
    };

    return (
        <div className="projects-page">

            {/* Center-screen Alert */}
            <Alert
                show={Boolean(alertConfig)}
                type={alertConfig?.type || "info"}
                title={alertConfig?.title}
                message={alertConfig?.message}
                confirmText={alertConfig?.confirmText || "OK"}
                onConfirm={alertConfig?.onConfirm}
                onClose={() => setAlertConfig(null)}
                onCancel={
                    alertConfig?.type === "warning"
                        ? () => setAlertConfig(null)
                        : undefined
                }
                cancelText="Cancel"
            />

            {/* Header */}
            <div className="projects-page-header">
                <div>
                    <span className="projects-eyebrow">
                        WORKSPACE / PROJECTS
                    </span>

                    <h1>Project Management</h1>

                    <p>
                        Create, organize and manage your company projects.
                    </p>
                </div>

                <button
                    onClick={openCreateModal}
                    className="projects-primary-button"
                >
                    <Plus size={18} />
                    Create Project
                </button>
            </div>

            {/* Messages */}
            {error && !showModal && (
                <div className="projects-alert projects-alert-error">
                    <AlertCircle size={18} />
                    <span>{error}</span>
                    <button onClick={() => setError("")}>
                        <X size={16} />
                    </button>
                </div>
            )}

            {success && (
                <div className="projects-alert projects-alert-success">
                    <CheckCircle2 size={18} />
                    <span>{success}</span>
                    <button onClick={() => setSuccess("")}>
                        <X size={16} />
                    </button>
                </div>
            )}

            {/* Statistics */}
            <div className="projects-stats-grid">
                <StatCard
                    title="Total Projects"
                    value={totalProjects}
                    icon={<FolderKanban size={21} />}
                    color="blue"
                />

                <StatCard
                    title="Active Projects"
                    value={activeProjects}
                    icon={<Clock size={21} />}
                    color="green"
                />

                <StatCard
                    title="Completed"
                    value={completedProjects}
                    icon={<CheckCircle2 size={21} />}
                    color="purple"
                />

                <StatCard
                    title="Planning"
                    value={planningProjects}
                    icon={<CalendarDays size={21} />}
                    color="orange"
                />
            </div>

            {/* Projects panel */}
            <div className="projects-content-card">
                <div className="projects-content-header">
                    <div>
                        <h2>All Projects</h2>
                        <p>Manage and track your project activities.</p>
                    </div>

                    <div className="projects-toolbar">
                        <div className="projects-search">
                            <Search size={17} />

                            <input
                                type="text"
                                value={search}
                                onChange={(event) =>
                                    setSearch(event.target.value)
                                }
                                placeholder="Search projects..."
                            />
                        </div>

                        <select
                            className="projects-filter"
                            value={statusFilter}
                            onChange={(event) =>
                                setStatusFilter(event.target.value)
                            }
                        >
                            <option value="all">All Statuses</option>

                            {statusOptions.map((option) => (
                                <option
                                    key={option.value}
                                    value={option.value}
                                >
                                    {option.label}
                                </option>
                            ))}
                        </select>

                        <button
                            className="projects-refresh"
                            onClick={fetchData}
                            disabled={loading}
                            title="Refresh projects"
                        >
                            <Loader2
                                size={17}
                                className={loading ? "projects-spinner" : ""}
                            />
                        </button>
                    </div>
                </div>

                {/* Project list */}
                {loading ? (
                    <div className="projects-loading">
                        <Loader2
                            size={32}
                            className="projects-spinner"
                        />
                        Loading projects...
                    </div>
                ) : filteredProjects.length === 0 ? (
                    <div className="projects-empty">
                        <div className="projects-empty-icon">
                            <FolderKanban size={30} />
                        </div>

                        <h3>No projects found</h3>

                        <p>
                            Create a project or change your search filters.
                        </p>

                        <button
                            onClick={openCreateModal}
                            className="projects-primary-button"
                        >
                            <Plus size={16} />
                            Create Project
                        </button>
                    </div>
                ) : (
                    <div className="projects-grid">
                        {filteredProjects.map((project) => (
                            <ProjectCard
                                key={project._id}
                                project={project}
                                onEdit={openEditModal}
                                onDelete={handleDelete}
                            />
                        ))}
                    </div>
                )}

                <div className="projects-footer">
                    Showing {filteredProjects.length} of {totalProjects} projects
                </div>
            </div>

            {/* Modal rendered directly under document.body */}
            {showModal &&
                createPortal(
                    <div
                        className="projects-modal-overlay"
                        onMouseDown={(event) => {
                            if (event.target === event.currentTarget) {
                                closeModal();
                            }
                        }}
                    >
                        <div
                            className="projects-modal"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="projects-modal-title"
                        >
                            {/* Fixed header */}
                            <div className="projects-modal-header">
                                <div>
                                    <h2 id="projects-modal-title">
                                        {editingProject
                                            ? "Edit Project"
                                            : "Create New Project"}
                                    </h2>

                                    <p>
                                        Enter project details and assign employees.
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={closeModal}
                                    disabled={saving}
                                    className="projects-modal-close"
                                    aria-label="Close modal"
                                >
                                    <X size={20} />
                                </button>
                            </div>

                            <form
                                onSubmit={handleSubmit}
                                className="projects-modal-form"
                            >
                                {/* Scrollable content */}
                                <div
                                    className="projects-modal-scroll"
                                    data-lenis-prevent
                                >
                                    {error && (
                                        <div className="projects-modal-error">
                                            <AlertCircle size={17} />
                                            {error}
                                        </div>
                                    )}

                                    <div className="projects-form-grid">
                                        <FormField
                                            label="Project Name"
                                            required
                                        >
                                            <input
                                                name="name"
                                                value={formData.name}
                                                onChange={handleChange}
                                                placeholder="Enter project name"
                                                maxLength={100}
                                                required
                                            />
                                        </FormField>

                                        <FormField
                                            label="Project Code"
                                            required
                                        >
                                            <input
                                                name="projectCode"
                                                value={formData.projectCode}
                                                onChange={handleChange}
                                                placeholder="Example: WF-001"
                                                required
                                                className="uppercase"
                                            />
                                        </FormField>

                                        <div className="projects-form-group projects-full-width">
                                            <label>
                                                Description <span>*</span>
                                            </label>

                                            <textarea
                                                name="description"
                                                value={formData.description}
                                                onChange={handleChange}
                                                placeholder="Describe the project..."
                                                rows={3}
                                                required
                                            />
                                        </div>

                                        <FormField
                                            label="Start Date"
                                            required
                                        >
                                            <input
                                                type="date"
                                                name="startDate"
                                                value={formData.startDate}
                                                onChange={handleChange}
                                                required
                                            />
                                        </FormField>

                                        <FormField
                                            label="End Date"
                                            required
                                        >
                                            <input
                                                type="date"
                                                name="endDate"
                                                value={formData.endDate}
                                                onChange={handleChange}
                                                min={formData.startDate || undefined}
                                                required
                                            />
                                        </FormField>

                                        <FormField label="Project Status">
                                            <select
                                                name="status"
                                                value={formData.status}
                                                onChange={handleChange}
                                            >
                                                {statusOptions.map((option) => (
                                                    <option
                                                        key={option.value}
                                                        value={option.value}
                                                    >
                                                        {option.label}
                                                    </option>
                                                ))}
                                            </select>
                                        </FormField>

                                        <FormField label="Priority">
                                            <select
                                                name="priority"
                                                value={formData.priority}
                                                onChange={handleChange}
                                            >
                                                {priorityOptions.map((option) => (
                                                    <option
                                                        key={option.value}
                                                        value={option.value}
                                                    >
                                                        {option.label}
                                                    </option>
                                                ))}
                                            </select>
                                        </FormField>
                                    </div>

                                    {/* Team members */}
                                    <div className="projects-team-selection">
                                        <div className="projects-team-selection-header">
                                            <label>Assign Team Members</label>

                                            <span>
                                                {formData.teamMembers.length} selected
                                            </span>
                                        </div>

                                        <div
                                            className="projects-employee-list"
                                            data-lenis-prevent
                                        >
                                            {employees.filter(
                                                (employee) =>
                                                    employee.isActive !== false
                                            ).length === 0 ? (
                                                <p className="projects-no-employees">
                                                    No active employees available.
                                                </p>
                                            ) : (
                                                employees
                                                    .filter(
                                                        (employee) =>
                                                            employee.isActive !== false
                                                    )
                                                    .map((employee) => {
                                                        const employeeId = getId(employee);

                                                        const selected =
                                                            formData.teamMembers.includes(
                                                                employeeId
                                                            );

                                                        return (
                                                            <label
                                                                key={employeeId}
                                                                className={`projects-employee-option ${selected ? "selected" : ""
                                                                    }`}
                                                            >
                                                                <input
                                                                    type="checkbox"
                                                                    checked={selected}
                                                                    onChange={() =>
                                                                        handleTeamMemberChange(
                                                                            employeeId
                                                                        )
                                                                    }
                                                                />

                                                                <div className="projects-employee-avatar">
                                                                    {employee.name
                                                                        ?.charAt(0)
                                                                        ?.toUpperCase() || "E"}
                                                                </div>

                                                                <div className="projects-employee-details">
                                                                    <strong>
                                                                        {employee.name}
                                                                    </strong>

                                                                    <small>
                                                                        {employee.designation ||
                                                                            employee.department ||
                                                                            "Employee"}
                                                                    </small>
                                                                </div>
                                                            </label>
                                                        );
                                                    })
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Fixed footer */}
                                <div className="projects-modal-footer">
                                    <button
                                        type="button"
                                        onClick={closeModal}
                                        disabled={saving}
                                        className="projects-cancel-button"
                                    >
                                        Cancel
                                    </button>

                                    <button
                                        type="submit"
                                        disabled={saving}
                                        className="projects-submit-button"
                                    >
                                        {saving ? (
                                            <>
                                                <Loader2
                                                    size={17}
                                                    className="projects-spinner"
                                                />
                                                Saving...
                                            </>
                                        ) : (
                                            <>
                                                <Plus size={17} />
                                                {editingProject
                                                    ? "Update Project"
                                                    : "Create Project"}
                                            </>
                                        )}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>,
                    document.body
                )}
        </div>
    );
}

// Form field
function FormField({ label, required, children }) {
    return (
        <div className="projects-form-group">
            <label>
                {label}
                {required && <span>*</span>}
            </label>

            {children}
        </div>
    );
}

// Statistics card
function StatCard({ title, value, icon, color }) {
    return (
        <div className={`projects-stat-card projects-stat-${color}`}>
            <div className="projects-stat-icon">
                {icon}
            </div>

            <div>
                <span>{title}</span>
                <h2>{value}</h2>
            </div>
        </div>
    );
}

// Project card
function ProjectCard({ project, onEdit, onDelete }) {
    const teamMembers = Array.isArray(project.teamMembers)
        ? project.teamMembers
        : [];

    const statusLabel =
        statusOptions.find(
            (option) => option.value === project.status
        )?.label || project.status || "Planning";

    const priorityLabel =
        priorityOptions.find(
            (option) => option.value === project.priority
        )?.label || project.priority || "Medium";

    const progress = Math.min(
        100,
        Math.max(0, Number(project.progress) || 0)
    );

    return (
        <div className="project-card">
            <div className="project-card-top">
                <div className="project-card-icon">
                    <FolderKanban size={21} />
                </div>

                <div className="project-card-actions">
                    <button
                        onClick={() => onEdit(project)}
                        title="Edit project"
                    >
                        <Pencil size={16} />
                    </button>

                    <button
                        className="project-delete-action"
                        onClick={() => onDelete(project)}
                        title="Delete project"
                    >
                        <Trash2 size={16} />
                    </button>
                </div>
            </div>

            <div className="project-code">
                {project.projectCode}
            </div>

            <div className="project-card-title-row">
                <h3>{project.name}</h3>
            </div>

            <p className="project-description">
                {project.description || "No description available."}
            </p>

            <div className="project-badges">
                <span
                    className={`project-status project-status-${project.status}`}
                >
                    {statusLabel}
                </span>

                <span
                    className={`project-priority project-priority-${project.priority}`}
                >
                    <Flag size={12} />
                    {priorityLabel}
                </span>
            </div>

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

            <div className="project-dates">
                <div>
                    <span>Start Date</span>
                    <strong>{formatDate(project.startDate)}</strong>
                </div>

                <div>
                    <span>End Date</span>
                    <strong>{formatDate(project.endDate)}</strong>
                </div>
            </div>

            <div className="project-team">
                <div className="project-team-heading">
                    <span>Team Members</span>
                    <strong>{teamMembers.length}</strong>
                </div>

                <div className="project-team-avatars">
                    {teamMembers.slice(0, 4).map((member, index) => (
                        <div
                            key={getId(member) || index}
                            title={
                                typeof member === "object"
                                    ? member.name
                                    : "Team member"
                            }
                            className="project-member-avatar"
                        >
                            {typeof member === "object"
                                ? member.name?.charAt(0)?.toUpperCase() || "E"
                                : "E"}
                        </div>
                    ))}

                    {teamMembers.length > 4 && (
                        <span className="project-more-members">
                            +{teamMembers.length - 4}
                        </span>
                    )}
                </div>
            </div>

            <div className="project-manager">
                <span>Project Manager</span>

                <strong>
                    {typeof project.manager === "object"
                        ? project.manager?.name || "Assigned Manager"
                        : "Assigned Manager"}
                </strong>
            </div>
        </div>
    );
}
