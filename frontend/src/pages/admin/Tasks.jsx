
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
    Plus,
    Search,
    ClipboardList,
    Clock,
    CheckCircle2,
    AlertCircle,
    Pencil,
    Trash2,
    X,
    Loader2,
    CalendarDays,
    UserRound,
    FolderKanban,
    Flag,
    RefreshCw,
    LayoutGrid,
    List,
} from "lucide-react";

import api from "../../services/api";
import KanbanBoard from "./KanbanBoard";
import Alert from "../../components/common/Alert";
import "./Tasks.css";

const initialForm = {
    title: "",
    description: "",
    project: "",
    assignedTo: "",
    priority: "medium",
    status: "todo",
    progress: 0,
    startDate: "",
    dueDate: "",
};

const priorities = ["low", "medium", "high", "critical"];

const statuses = [
    "todo",
    "in-progress",
    "in-review",
    "completed",
    "blocked",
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

    return [];
};

const getErrorMessage = (error) =>
    error?.response?.data?.message ||
    error?.response?.data?.error ||
    error?.message ||
    "Something went wrong. Please try again.";

const toDateInput = (value) => {
    if (!value) return "";
    return new Date(value).toISOString().slice(0, 10);
};

const formatDate = (value) => {
    if (!value) return "Not set";

    return new Date(value).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

const label = (value = "") =>
    value
        .split("-")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");

function Tasks() {
    const [tasks, setTasks] = useState([]);
    const [projects, setProjects] = useState([]);
    const [employees, setEmployees] = useState([]);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [reassigningTaskId, setReassigningTaskId] = useState("");
    const [viewMode, setViewMode] = useState("list");
    const [updatingStatusTaskId, setUpdatingStatusTaskId] = useState("");

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [priorityFilter, setPriorityFilter] = useState("all");

    const [showModal, setShowModal] = useState(false);
    const [editingTask, setEditingTask] = useState(null);
    const [formData, setFormData] = useState(initialForm);

    // Center-screen alert state
    const [alertConfig, setAlertConfig] = useState(null);

    // Fetch tasks, projects and employees
    const fetchData = async () => {
        setLoading(true);
        setError("");

        try {
            const [taskResponse, projectResponse, employeeResponse] =
                await Promise.all([
                    api.get("/tasks"),
                    api.get("/projects"),
                    api.get("/employees"),
                ]);

            setTasks(getArray(taskResponse, "tasks"));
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

    // Lock background scrolling while modal is open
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

    // Search and filter tasks
    const filteredTasks = useMemo(() => {
        return tasks.filter((task) => {
            const searchValue = search.toLowerCase();

            const projectName =
                typeof task.project === "object"
                    ? task.project?.name || ""
                    : "";

            const employeeName =
                typeof task.assignedTo === "object"
                    ? task.assignedTo?.name || ""
                    : "";

            const rejectionReason = task.rejectionReason || "";

            const matchesSearch =
                task.title?.toLowerCase().includes(searchValue) ||
                task.description?.toLowerCase().includes(searchValue) ||
                projectName.toLowerCase().includes(searchValue) ||
                employeeName.toLowerCase().includes(searchValue) ||
                rejectionReason.toLowerCase().includes(searchValue);

            const matchesStatus =
                statusFilter === "all" || task.status === statusFilter;

            const matchesPriority =
                priorityFilter === "all" ||
                task.priority === priorityFilter;

            return matchesSearch && matchesStatus && matchesPriority;
        });
    }, [tasks, search, statusFilter, priorityFilter]);

    // Dashboard statistics
    const totalTasks = tasks.length;

    const completedTasks = tasks.filter(
        (task) => task.status === "completed"
    ).length;

    const activeTasks = tasks.filter(
        (task) => task.status === "in-progress"
    ).length;

    const pendingTasks = tasks.filter(
        (task) => task.status === "todo"
    ).length;

    // Open create modal
    const openCreateModal = () => {
        setEditingTask(null);
        setFormData(initialForm);
        setError("");
        setShowModal(true);
    };

    // Open edit modal
    const openEditModal = (task) => {
        setEditingTask(task);

        setFormData({
            title: task.title || "",
            description: task.description || "",
            project: getId(task.project),
            assignedTo: getId(task.assignedTo),
            priority: task.priority || "medium",
            status: task.status || "todo",
            progress: Number(task.progress) || 0,
            startDate: toDateInput(task.startDate),
            dueDate: toDateInput(task.dueDate),
        });

        setError("");
        setShowModal(true);
    };

    // Close modal
    const closeModal = () => {
        if (saving) return;

        setShowModal(false);
        setEditingTask(null);
        setFormData(initialForm);
        setError("");
    };

    // Handle form inputs
    const handleChange = (event) => {
        const { name, value } = event.target;

        setFormData((previous) => ({
            ...previous,
            [name]: value,
        }));
    };

    // Handle progress input
    const handleProgressChange = (event) => {
        const value = Math.min(
            100,
            Math.max(0, Number(event.target.value) || 0)
        );

        setFormData((previous) => ({
            ...previous,
            progress: value,
            status:
                value === 100
                    ? "completed"
                    : previous.status === "completed"
                        ? "in-progress"
                        : previous.status,
        }));
    };

    // Create or update task
    const handleSubmit = async (event) => {
        event.preventDefault();

        setError("");
        setSuccess("");

        if (
            !formData.title.trim() ||
            !formData.description.trim() ||
            !formData.project ||
            !formData.assignedTo ||
            !formData.startDate ||
            !formData.dueDate
        ) {
            setError("Please complete all required fields.");
            return;
        }

        if (new Date(formData.dueDate) < new Date(formData.startDate)) {
            setError("Due date cannot be before the start date.");
            return;
        }

        const payload = {
            title: formData.title.trim(),
            description: formData.description.trim(),
            project: formData.project,
            assignedTo: formData.assignedTo,
            priority: formData.priority,
            status: formData.status,
            progress:
                formData.status === "completed"
                    ? 100
                    : Number(formData.progress),
            startDate: formData.startDate,
            dueDate: formData.dueDate,
        };

        setSaving(true);

        try {
            if (editingTask) {
                await api.put(`/tasks/${editingTask._id}`, payload);
                setSuccess("Task updated successfully.");
            } else {
                await api.post("/tasks", payload);
                setSuccess("Task created and assigned successfully.");
            }

            setShowModal(false);
            setEditingTask(null);
            setFormData(initialForm);

            await fetchData();
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setSaving(false);
        }
    };

    // Show delete confirmation
    const handleDelete = (task) => {
        setAlertConfig({
            type: "warning",
            title: "Delete Task?",
            message: `Are you sure you want to delete "${task.title}"? This action cannot be undone.`,
            confirmText: "Delete Task",
            onConfirm: () => performDelete(task),
        });
    };

    // Perform task deletion
    const performDelete = async (task) => {
        setAlertConfig(null);
        setError("");
        setSuccess("");

        try {
            await api.delete(`/tasks/${task._id}`);

            setTasks((previous) =>
                previous.filter((item) => item._id !== task._id)
            );

            setAlertConfig({
                type: "success",
                title: "Task Deleted",
                message: `"${task.title}" was deleted successfully.`,
            });
        } catch (err) {
            setAlertConfig({
                type: "error",
                title: "Delete Failed",
                message: getErrorMessage(err),
            });
        }
    };

    // Reassign rejected task to same or another employee
    const handleReassign = async (task, employeeId = "") => {
        const targetEmployeeId =
            employeeId || getId(task.assignedTo);

        if (!targetEmployeeId) {
            setError("Please select an employee.");
            return;
        }

        const targetEmployee = employees.find(
            (employee) => employee._id === targetEmployeeId
        );

        const employeeName =
            targetEmployee?.name ||
            (typeof task.assignedTo === "object"
                ? task.assignedTo?.name
                : "the assigned employee");

        const confirmed = window.confirm(
            `Reassign "${task.title}" to ${employeeName}?`
        );

        if (!confirmed) return;

        setError("");
        setSuccess("");
        setReassigningTaskId(task._id);

        try {
            const response = await api.patch(
                `/tasks/${task._id}/reassign`,
                {
                    assignedTo: targetEmployeeId,
                }
            );

            setSuccess(
                response.data?.message ||
                "Task reassigned successfully."
            );

            await fetchData();
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setReassigningTaskId("");
        }
    };

    // Change task status by dragging it on the Kanban board
    const handleKanbanStatusChange = async (task, nextStatus) => {
        setError("");
        setSuccess("");

        const currentProgress = Number(task.progress) || 0;
        const nextProgress =
            nextStatus === "completed"
                ? 100
                : nextStatus === "todo"
                    ? 0
                    : Math.min(currentProgress, 99);

        setUpdatingStatusTaskId(task._id);

        try {
            await api.put(`/tasks/${task._id}`, {
                status: nextStatus,
                progress: nextProgress,
            });

            setTasks((previous) =>
                previous.map((item) =>
                    item._id === task._id
                        ? {
                            ...item,
                            status: nextStatus,
                            progress: nextProgress,
                        }
                        : item
                )
            );

            setSuccess(
                `"${task.title}" moved to ${label(nextStatus)} successfully.`
            );
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setUpdatingStatusTaskId("");
        }
    };

    return (
        <div className="tasks-page">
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

            {/* Page Header */}
            <div className="tasks-page-header">
                <div>
                    <span className="tasks-eyebrow">
                        WORKSPACE / TASKS
                    </span>

                    <h1>Task Management</h1>

                    <p>
                        Create, assign and monitor employee tasks.
                    </p>
                </div>

                <button
                    className="tasks-primary-button"
                    onClick={openCreateModal}
                >
                    <Plus size={18} />
                    Create Task
                </button>
            </div>

            {/* Error Message */}
            {error && !showModal && (
                <div className="tasks-alert tasks-alert-error">
                    <AlertCircle size={18} />
                    <span>{error}</span>
                    <button onClick={() => setError("")}>
                        <X size={16} />
                    </button>
                </div>
            )}

            {/* Success Message */}
            {success && (
                <div className="tasks-alert tasks-alert-success">
                    <CheckCircle2 size={18} />
                    <span>{success}</span>
                    <button onClick={() => setSuccess("")}>
                        <X size={16} />
                    </button>
                </div>
            )}

            {/* Statistics */}
            <div className="tasks-stats-grid">
                <StatCard
                    title="Total Tasks"
                    value={totalTasks}
                    icon={<ClipboardList size={21} />}
                    color="blue"
                />

                <StatCard
                    title="In Progress"
                    value={activeTasks}
                    icon={<Clock size={21} />}
                    color="orange"
                />

                <StatCard
                    title="Completed"
                    value={completedTasks}
                    icon={<CheckCircle2 size={21} />}
                    color="green"
                />

                <StatCard
                    title="To Do"
                    value={pendingTasks}
                    icon={<CalendarDays size={21} />}
                    color="purple"
                />
            </div>

            {/* Tasks Table */}
            <section className="tasks-content-card">
                <div className="tasks-content-header">
                    <div>
                        <h2>All Tasks</h2>
                        <p>
                            Review assignments and task progress.
                        </p>
                    </div>

                    <div className="tasks-toolbar">
                        <div className="tasks-search">
                            <Search size={17} />

                            <input
                                value={search}
                                onChange={(event) =>
                                    setSearch(event.target.value)
                                }
                                placeholder="Search tasks..."
                            />
                        </div>

                        <select
                            value={statusFilter}
                            onChange={(event) =>
                                setStatusFilter(event.target.value)
                            }
                            className="tasks-filter"
                        >
                            <option value="all">All Statuses</option>

                            {statuses.map((status) => (
                                <option key={status} value={status}>
                                    {label(status)}
                                </option>
                            ))}
                        </select>

                        <select
                            value={priorityFilter}
                            onChange={(event) =>
                                setPriorityFilter(event.target.value)
                            }
                            className="tasks-filter"
                        >
                            <option value="all">All Priorities</option>

                            {priorities.map((priority) => (
                                <option key={priority} value={priority}>
                                    {label(priority)}
                                </option>
                            ))}
                        </select>

                        <div className="tasks-view-toggle">
                            <button
                                type="button"
                                className={viewMode === "list" ? "active" : ""}
                                onClick={() => setViewMode("list")}
                                title="List view"
                            >
                                <List size={16} />
                            </button>

                            <button
                                type="button"
                                className={viewMode === "board" ? "active" : ""}
                                onClick={() => setViewMode("board")}
                                title="Kanban board"
                            >
                                <LayoutGrid size={16} />
                            </button>
                        </div>

                        <button
                            className="tasks-refresh"
                            onClick={fetchData}
                            disabled={loading}
                            title="Refresh tasks"
                        >
                            <Loader2
                                size={17}
                                className={loading ? "tasks-spinner" : ""}
                            />
                        </button>
                    </div>
                </div>

                {loading ? (
                    <div className="tasks-loading">
                        <Loader2
                            size={30}
                            className="tasks-spinner"
                        />
                        Loading tasks...
                    </div>
                ) : filteredTasks.length === 0 ? (
                    <div className="tasks-empty">
                        <div className="tasks-empty-icon">
                            <ClipboardList size={30} />
                        </div>

                        <h3>No tasks found</h3>

                        <p>
                            Create a task or change your filters.
                        </p>

                        <button
                            className="tasks-primary-button"
                            onClick={openCreateModal}
                        >
                            <Plus size={16} />
                            Create Task
                        </button>
                    </div>
                ) : viewMode === "board" ? (
                    <KanbanBoard
                        tasks={filteredTasks}
                        onStatusChange={handleKanbanStatusChange}
                        onEdit={openEditModal}
                        updatingStatusTaskId={updatingStatusTaskId}
                    />
                ) : (
                    <div className="tasks-table-wrapper">
                        <table className="tasks-table">
                            <thead>
                                <tr>
                                    <th>Task</th>
                                    <th>Project</th>
                                    <th>Assigned To</th>
                                    <th>Priority</th>
                                    <th>Status</th>
                                    <th>Acceptance</th>
                                    <th>Due Date</th>
                                    <th>Progress</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>

                            <tbody>
                                {filteredTasks.map((task) => (
                                    <TaskRow
                                        key={task._id}
                                        task={task}
                                        employees={employees}
                                        onEdit={openEditModal}
                                        onDelete={handleDelete}
                                        onReassign={handleReassign}
                                        reassigningTaskId={reassigningTaskId}
                                    />
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                <div className="tasks-footer">
                    Showing {filteredTasks.length} of {totalTasks} tasks
                </div>
            </section>

            {/* Create / Edit Modal */}
            {showModal &&
                createPortal(
                    <div
                        className="tasks-modal-overlay"
                        onMouseDown={(event) => {
                            if (event.target === event.currentTarget) {
                                closeModal();
                            }
                        }}
                    >
                        <div
                            className="tasks-modal"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="tasks-modal-title"
                        >
                            <div className="tasks-modal-header">
                                <div>
                                    <h2 id="tasks-modal-title">
                                        {editingTask
                                            ? "Edit Task"
                                            : "Create New Task"}
                                    </h2>

                                    <p>
                                        Add task details and assign it to an employee.
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    className="tasks-modal-close"
                                    onClick={closeModal}
                                    disabled={saving}
                                    aria-label="Close modal"
                                >
                                    <X size={20} />
                                </button>
                            </div>

                            <form
                                className="tasks-modal-form"
                                onSubmit={handleSubmit}
                            >
                                <div
                                    className="tasks-modal-scroll"
                                    data-lenis-prevent
                                >
                                    {error && (
                                        <div className="tasks-modal-error">
                                            <AlertCircle size={17} />
                                            {error}
                                        </div>
                                    )}

                                    <div className="tasks-form-grid">
                                        <FormField
                                            label="Task Title"
                                            required
                                        >
                                            <input
                                                name="title"
                                                value={formData.title}
                                                onChange={handleChange}
                                                placeholder="Enter task title"
                                                maxLength={150}
                                                required
                                            />
                                        </FormField>

                                        <FormField
                                            label="Project"
                                            required
                                        >
                                            <select
                                                name="project"
                                                value={formData.project}
                                                onChange={handleChange}
                                                required
                                            >
                                                <option value="">
                                                    Select project
                                                </option>

                                                {projects.map((project) => (
                                                    <option
                                                        key={project._id}
                                                        value={project._id}
                                                    >
                                                        {project.name}
                                                    </option>
                                                ))}
                                            </select>
                                        </FormField>

                                        <div className="tasks-form-group tasks-full-width">
                                            <label>
                                                Description <span>*</span>
                                            </label>

                                            <textarea
                                                name="description"
                                                value={formData.description}
                                                onChange={handleChange}
                                                placeholder="Describe the task..."
                                                rows={3}
                                                required
                                            />
                                        </div>

                                        <FormField
                                            label="Assign Employee"
                                            required
                                        >
                                            <select
                                                name="assignedTo"
                                                value={formData.assignedTo}
                                                onChange={handleChange}
                                                required
                                            >
                                                <option value="">
                                                    Select employee
                                                </option>

                                                {employees
                                                    .filter(
                                                        (employee) =>
                                                            employee.isActive !== false
                                                    )
                                                    .map((employee) => (
                                                        <option
                                                            key={employee._id}
                                                            value={employee._id}
                                                        >
                                                            {employee.name} - {employee.email}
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
                                                {priorities.map((priority) => (
                                                    <option
                                                        key={priority}
                                                        value={priority}
                                                    >
                                                        {label(priority)}
                                                    </option>
                                                ))}
                                            </select>
                                        </FormField>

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
                                            label="Due Date"
                                            required
                                        >
                                            <input
                                                type="date"
                                                name="dueDate"
                                                value={formData.dueDate}
                                                onChange={handleChange}
                                                min={formData.startDate || undefined}
                                                required
                                            />
                                        </FormField>

                                        {editingTask && (
                                            <>
                                                <FormField label="Work Status">
                                                    <select
                                                        name="status"
                                                        value={formData.status}
                                                        onChange={handleChange}
                                                    >
                                                        {statuses.map((status) => (
                                                            <option
                                                                key={status}
                                                                value={status}
                                                            >
                                                                {label(status)}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </FormField>

                                                <FormField label="Progress (%)">
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        max="100"
                                                        value={formData.progress}
                                                        onChange={handleProgressChange}
                                                    />
                                                </FormField>
                                            </>
                                        )}
                                    </div>

                                    {editingTask && (
                                        <div className="tasks-acceptance-note">
                                            <AlertCircle size={16} />

                                            Employee acceptance is managed separately.
                                            Current acceptance:{" "}

                                            <strong>
                                                {label(
                                                    editingTask.acceptanceStatus ||
                                                    "pending"
                                                )}
                                            </strong>
                                        </div>
                                    )}
                                </div>

                                <div className="tasks-modal-footer">
                                    <button
                                        type="button"
                                        className="tasks-cancel-button"
                                        onClick={closeModal}
                                        disabled={saving}
                                    >
                                        Cancel
                                    </button>

                                    <button
                                        type="submit"
                                        className="tasks-submit-button"
                                        disabled={saving}
                                    >
                                        {saving ? (
                                            <>
                                                <Loader2
                                                    size={17}
                                                    className="tasks-spinner"
                                                />
                                                Saving...
                                            </>
                                        ) : (
                                            <>
                                                <Plus size={17} />

                                                {editingTask
                                                    ? "Update Task"
                                                    : "Create Task"}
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

// Reusable Form Field
function FormField({ label: fieldLabel, required, children }) {
    return (
        <div className="tasks-form-group">
            <label>
                {fieldLabel}
                {required && <span>*</span>}
            </label>

            {children}
        </div>
    );
}

// Statistics Card
function StatCard({ title, value, icon, color }) {
    return (
        <div className={`tasks-stat-card tasks-stat-${color}`}>
            <div className="tasks-stat-icon">
                {icon}
            </div>

            <div>
                <span>{title}</span>
                <h2>{value}</h2>
            </div>
        </div>
    );
}

// Task Table Row
function TaskRow({
    task,
    employees,
    onEdit,
    onDelete,
    onReassign,
    reassigningTaskId,
}) {
    const [selectedEmployeeId, setSelectedEmployeeId] = useState(
        getId(task.assignedTo)
    );

    useEffect(() => {
        setSelectedEmployeeId(getId(task.assignedTo));
    }, [task._id, task.assignedTo]);

    const projectName =
        typeof task.project === "object"
            ? task.project?.name
            : "Project";

    const employeeName =
        typeof task.assignedTo === "object"
            ? task.assignedTo?.name
            : "Employee";

    const acceptance = task.acceptanceStatus || "pending";

    const rejectionReason =
        typeof task.rejectionReason === "string"
            ? task.rejectionReason.trim()
            : "";

    const isReassigning = reassigningTaskId === task._id;

    const activeEmployees = employees.filter(
        (employee) => employee.isActive !== false
    );

    return (
        <tr>
            <td>
                <div className="tasks-table-title">
                    <strong>{task.title}</strong>
                    <span>{task.description}</span>
                </div>
            </td>

            <td>
                <div className="tasks-table-detail">
                    <FolderKanban size={14} />
                    {projectName || "Project"}
                </div>
            </td>

            <td>
                <div className="tasks-table-detail">
                    <UserRound size={14} />
                    {employeeName || "Employee"}
                </div>
            </td>

            <td>
                <span
                    className={`tasks-priority-badge priority-${task.priority}`}
                >
                    <Flag size={12} />
                    {label(task.priority || "medium")}
                </span>
            </td>

            <td>
                <span
                    className={`tasks-status-badge status-${task.status}`}
                >
                    {label(task.status || "todo")}
                </span>
            </td>

            <td>
                <div className="tasks-acceptance-cell">
                    <span
                        className={`tasks-acceptance-badge acceptance-${acceptance}`}
                    >
                        {label(acceptance)}
                    </span>

                    {acceptance === "rejected" && (
                        <>
                            <div className="tasks-rejection-reason">
                                <strong>Employee's Reason:</strong>

                                <span>
                                    {rejectionReason ||
                                        "No rejection reason provided."}
                                </span>
                            </div>

                            <button
                                type="button"
                                className="tasks-reassign-button"
                                onClick={() => onReassign(task)}
                                disabled={Boolean(reassigningTaskId)}
                                title="Reassign to the same employee"
                            >
                                {isReassigning ? (
                                    <Loader2
                                        size={14}
                                        className="tasks-spinner"
                                    />
                                ) : (
                                    <RefreshCw size={14} />
                                )}

                                {isReassigning
                                    ? "Reassigning..."
                                    : "Reassign to Same Employee"}
                            </button>

                            <div className="tasks-reassign-other">
                                <label>
                                    Choose another employee
                                </label>

                                <select
                                    value={selectedEmployeeId}
                                    onChange={(event) =>
                                        setSelectedEmployeeId(
                                            event.target.value
                                        )
                                    }
                                    disabled={Boolean(reassigningTaskId)}
                                >
                                    <option value="">
                                        Select employee
                                    </option>

                                    {activeEmployees.map((employee) => (
                                        <option
                                            key={employee._id}
                                            value={employee._id}
                                        >
                                            {employee.name}
                                        </option>
                                    ))}
                                </select>

                                <button
                                    type="button"
                                    className="tasks-reassign-other-button"
                                    onClick={() =>
                                        onReassign(
                                            task,
                                            selectedEmployeeId
                                        )
                                    }
                                    disabled={
                                        !selectedEmployeeId ||
                                        selectedEmployeeId === getId(task.assignedTo) ||
                                        Boolean(reassigningTaskId)
                                    }
                                >
                                    {isReassigning ? (
                                        <Loader2
                                            size={14}
                                            className="tasks-spinner"
                                        />
                                    ) : (
                                        <RefreshCw size={14} />
                                    )}

                                    Reassign to Selected Employee
                                </button>
                            </div>
                        </>
                    )}
                </div>
            </td>

            <td>
                <div className="tasks-table-detail">
                    <CalendarDays size={14} />
                    {formatDate(task.dueDate)}
                </div>
            </td>

            <td>
                <div className="tasks-progress-cell">
                    <div className="tasks-progress-track">
                        <div
                            className="tasks-progress-fill"
                            style={{
                                width: `${Math.min(
                                    100,
                                    Math.max(
                                        0,
                                        Number(task.progress) || 0
                                    )
                                )}%`,
                            }}
                        />
                    </div>

                    <span>
                        {Number(task.progress) || 0}%
                    </span>
                </div>
            </td>

            <td>
                <div className="tasks-row-actions">
                    <button
                        type="button"
                        onClick={() => onEdit(task)}
                        title="Edit task"
                    >
                        <Pencil size={15} />
                    </button>

                    <button
                        type="button"
                        className="tasks-delete-button"
                        onClick={() => onDelete(task)}
                        title="Delete task"
                    >
                        <Trash2 size={15} />
                    </button>
                </div>
            </td>
        </tr>
    );
}

export default Tasks;
