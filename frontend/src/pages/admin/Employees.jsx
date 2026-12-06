
import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Search,
    Plus,
    Users,
    Mail,
    BriefcaseBusiness,
    Pencil,
    X,
    RefreshCw,
    UserRound,
    AlertCircle,
    CheckCircle2,
    UserX,
    Send,
} from "lucide-react";

import api from "../../services/api";
import Alert from "../../components/common/Alert";
import "./Employees.css";

function extractEmployees(response) {
    const payload = response?.data ?? response;

    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.employees)) return payload.employees;
    if (Array.isArray(payload?.users)) return payload.users;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.data?.employees)) {
        return payload.data.employees;
    }

    return [];
}

const emptyForm = {
    name: "",
    email: "",
    department: "",
    designation: "",
};

function Employees() {
    const [employees, setEmployees] = useState([]);
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [actionLoading, setActionLoading] = useState("");
    const [resendLoading, setResendLoading] = useState("");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [modalOpen, setModalOpen] = useState(false);
    const [editingEmployee, setEditingEmployee] = useState(null);
    const [form, setForm] = useState(emptyForm);

    // Center popup alert state
    const [alertConfig, setAlertConfig] = useState(null);

    const closeAlert = () => setAlertConfig(null);

    const showAlert = (config) => {
        setAlertConfig(config);
    };

    // Fetch employees
    const fetchEmployees = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const response = await api.get("/employees");
            setEmployees(extractEmployees(response));
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load employees. Please check the backend API."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchEmployees();
    }, [fetchEmployees]);

    // Close modal with Escape key
    useEffect(() => {
        if (!modalOpen) return;

        const handleEscape = (event) => {
            if (event.key === "Escape" && !saving) {
                setModalOpen(false);
                setEditingEmployee(null);
                setForm(emptyForm);
                setError("");
            }
        };

        document.addEventListener("keydown", handleEscape);

        return () => {
            document.removeEventListener("keydown", handleEscape);
        };
    }, [modalOpen, saving]);

    // Search employees
    const filteredEmployees = useMemo(() => {
        const query = search.trim().toLowerCase();

        if (!query) return employees;

        return employees.filter((employee) => {
            const name = employee.name || "";
            const email = employee.email || "";
            const department = employee.department || "";
            const designation = employee.designation || "";

            return (
                name.toLowerCase().includes(query) ||
                email.toLowerCase().includes(query) ||
                department.toLowerCase().includes(query) ||
                designation.toLowerCase().includes(query)
            );
        });
    }, [employees, search]);

    const activeCount = employees.filter(
        (employee) => employee.isActive !== false
    ).length;

    const inactiveCount = employees.length - activeCount;

    // Open Add Employee modal
    const openAddModal = () => {
        setEditingEmployee(null);
        setForm(emptyForm);
        setError("");
        setSuccess("");
        setModalOpen(true);
    };

    // Open Edit Employee modal
    const openEditModal = (employee) => {
        setEditingEmployee(employee);

        setForm({
            name: employee.name || "",
            email: employee.email || "",
            department: employee.department || "",
            designation: employee.designation || "",
        });

        setError("");
        setSuccess("");
        setModalOpen(true);
    };

    // Close modal
    const closeModal = () => {
        if (saving) return;

        setModalOpen(false);
        setEditingEmployee(null);
        setForm(emptyForm);
        setError("");
    };

    // Handle input changes
    const handleChange = (event) => {
        const { name, value } = event.target;

        setForm((previous) => ({
            ...previous,
            [name]: value,
        }));
    };

    // Create or update employee
    const handleSubmit = async (event) => {
        event.preventDefault();

        setError("");
        setSuccess("");

        if (!form.name.trim() || !form.email.trim()) {
            setError("Please enter the employee name and email.");
            return;
        }

        const payload = {
            name: form.name.trim(),
            department: form.department.trim(),
            designation: form.designation.trim(),
        };

        setSaving(true);

        try {
            if (editingEmployee) {
                await api.put(
                    `/employees/${editingEmployee._id}`,
                    payload
                );

                setSuccess("Employee updated successfully.");
            } else {
                const response = await api.post("/employees", {
                    ...payload,
                    email: form.email.trim(),
                });

                if (response.data?.emailSent === true) {
                    setSuccess(
                        "Employee created successfully. Password setup email sent."
                    );
                } else {
                    setSuccess(
                        "Employee created, but the password setup email could not be sent. You can resend it from the employee list."
                    );
                }
            }

            setModalOpen(false);
            setEditingEmployee(null);
            setForm(emptyForm);

            await fetchEmployees();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to save employee. Please check the entered details."
            );
        } finally {
            setSaving(false);
        }
    };

    // Execute activate/deactivate after confirmation
    const performToggleStatus = async (employee) => {
        closeAlert();

        const employeeName = employee.name || "This employee";
        const currentlyActive = employee.isActive !== false;

        const action = currentlyActive ? "deactivate" : "activate";
        const pastAction = currentlyActive ? "deactivated" : "activated";

        setError("");
        setSuccess("");
        setActionLoading(employee._id);

        try {
            const endpoint = currentlyActive
                ? `/employees/${employee._id}/deactivate`
                : `/employees/${employee._id}/activate`;

            await api.patch(endpoint);

            await fetchEmployees();

            showAlert({
                type: "success",
                title: "Status Updated",
                message: `${employeeName} has been ${pastAction} successfully.`,
            });
        } catch (err) {
            showAlert({
                type: "error",
                title: "Action Failed",
                message:
                    err.response?.data?.message ||
                    `Unable to ${action} employee.`,
            });
        } finally {
            setActionLoading("");
        }
    };

    // Activate or deactivate employee
    const handleToggleStatus = (employee) => {
        const employeeName = employee.name || "this employee";
        const currentlyActive = employee.isActive !== false;

        const action = currentlyActive ? "Deactivate" : "Activate";

        showAlert({
            type: "warning",
            title: `${action} Employee?`,
            message: currentlyActive
                ? `Are you sure you want to deactivate ${employeeName}? This employee will lose access to their workspace.`
                : `Are you sure you want to activate ${employeeName}?`,
            confirmText: action,
            cancelText: "Cancel",
            onConfirm: () => performToggleStatus(employee),
        });
    };

    // Execute password setup email resend
    const performResendSetupEmail = async (employee) => {
        closeAlert();

        setError("");
        setSuccess("");
        setResendLoading(employee._id);

        try {
            const response = await api.post(
                `/employees/${employee._id}/resend-setup-email`
            );

            showAlert({
                type: "success",
                title: "Email Sent",
                message:
                    response.data?.message ||
                    `Password setup email sent successfully to ${employee.email}.`,
            });

            await fetchEmployees();
        } catch (err) {
            showAlert({
                type: "error",
                title: "Email Failed",
                message:
                    err.response?.data?.message ||
                    "Unable to resend password setup email.",
            });
        } finally {
            setResendLoading("");
        }
    };

    // Resend employee password setup email
    const handleResendSetupEmail = (employee) => {
        showAlert({
            type: "warning",
            title: "Resend Setup Email?",
            message: `Do you want to resend the password setup email to ${employee.email}?`,
            confirmText: "Resend Email",
            cancelText: "Cancel",
            onConfirm: () => performResendSetupEmail(employee),
        });
    };

    return (
        <div className="em-page">

            {/* Center Alert Popup */}
            <Alert
                show={Boolean(alertConfig)}
                type={alertConfig?.type}
                title={alertConfig?.title}
                message={alertConfig?.message}
                confirmText={alertConfig?.confirmText}
                cancelText={alertConfig?.cancelText}
                onClose={closeAlert}
                onCancel={
                    alertConfig?.onConfirm
                        ? closeAlert
                        : undefined
                }
                onConfirm={alertConfig?.onConfirm}
            />

            {/* Page heading */}
            <section className="em-heading">
                <div>
                    <span className="em-eyebrow">TEAM MANAGEMENT</span>
                    <h2>Employees</h2>
                    <p>
                        Manage your team members and their workspace access.
                    </p>
                </div>

                <button
                    className="em-add-button"
                    onClick={openAddModal}
                >
                    <Plus size={18} />
                    Add Employee
                </button>
            </section>

            {/* Error message */}
            {error && !modalOpen && (
                <div className="em-message error">
                    <AlertCircle size={17} />
                    {error}

                    <button
                        onClick={() => setError("")}
                        aria-label="Dismiss error"
                    >
                        <X size={16} />
                    </button>
                </div>
            )}

            {/* Success message */}
            {success && (
                <div className="em-message success">
                    <CheckCircle2 size={17} />
                    {success}

                    <button
                        onClick={() => setSuccess("")}
                        aria-label="Dismiss message"
                    >
                        <X size={16} />
                    </button>
                </div>
            )}

            {/* Employee summary */}
            <section className="em-summary">

                <div className="em-summary-card">
                    <div className="em-summary-icon total">
                        <Users size={20} />
                    </div>

                    <div>
                        <span>Total Employees</span>
                        <strong>{employees.length}</strong>
                    </div>
                </div>

                <div className="em-summary-card">
                    <div className="em-summary-icon active">
                        <CheckCircle2 size={20} />
                    </div>

                    <div>
                        <span>Active Employees</span>
                        <strong>{activeCount}</strong>
                    </div>
                </div>

                <div className="em-summary-card">
                    <div className="em-summary-icon inactive">
                        <UserX size={20} />
                    </div>

                    <div>
                        <span>Inactive Employees</span>
                        <strong>{inactiveCount}</strong>
                    </div>
                </div>

            </section>

            {/* Employee table */}
            <section className="em-table-panel">

                <div className="em-table-toolbar">
                    <div>
                        <h3>Team Members</h3>
                        <p>
                            {filteredEmployees.length} employees found
                        </p>
                    </div>

                    <div className="em-toolbar-actions">

                        <div className="em-search">
                            <Search size={17} />

                            <input
                                type="search"
                                placeholder="Search employees..."
                                value={search}
                                onChange={(event) =>
                                    setSearch(event.target.value)
                                }
                            />
                        </div>

                        <button
                            className="em-refresh-button"
                            onClick={fetchEmployees}
                            disabled={loading}
                            title="Refresh employees"
                        >
                            <RefreshCw
                                size={17}
                                className={loading ? "em-rotating" : ""}
                            />
                        </button>

                    </div>
                </div>

                {loading ? (
                    <div className="em-state">
                        <div className="em-spinner" />
                        <p>Loading employees...</p>
                    </div>
                ) : filteredEmployees.length === 0 ? (
                    <div className="em-state">
                        <div className="em-empty-icon">
                            <Users size={29} />
                        </div>

                        <h3>
                            {search
                                ? "No employees found"
                                : "No employees yet"}
                        </h3>

                        <p>
                            {search
                                ? "Try another name, email, or department."
                                : "Add your first employee to get started."}
                        </p>

                        {!search && (
                            <button
                                className="em-add-button"
                                onClick={openAddModal}
                            >
                                <Plus size={17} />
                                Add Employee
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="em-table-scroll">
                        <table className="em-table">

                            <thead>
                                <tr>
                                    <th>EMPLOYEE</th>
                                    <th>DEPARTMENT</th>
                                    <th>JOB TITLE</th>
                                    <th>STATUS</th>
                                    <th>JOINED</th>
                                    <th>ACTIONS</th>
                                </tr>
                            </thead>

                            <tbody>
                                {filteredEmployees.map((employee) => {
                                    const name =
                                        employee.name || "Unnamed Employee";

                                    const active =
                                        employee.isActive !== false;

                                    const initials = name
                                        .split(" ")
                                        .filter(Boolean)
                                        .slice(0, 2)
                                        .map((word) => word[0])
                                        .join("")
                                        .toUpperCase();

                                    return (
                                        <tr key={employee._id}>

                                            <td>
                                                <div className="em-person">
                                                    <div className="em-person-avatar">
                                                        {initials || "U"}
                                                    </div>

                                                    <div className="em-person-details">
                                                        <strong>{name}</strong>

                                                        <span>
                                                            <Mail size={12} />
                                                            {employee.email}
                                                        </span>
                                                    </div>
                                                </div>
                                            </td>

                                            <td>
                                                <span className="em-department">
                                                    {employee.department ||
                                                        "Not assigned"}
                                                </span>
                                            </td>

                                            <td>
                                                <span className="em-job-title">
                                                    <BriefcaseBusiness size={13} />
                                                    {employee.designation ||
                                                        "Employee"}
                                                </span>
                                            </td>

                                            <td>
                                                <span
                                                    className={`em-status ${active
                                                        ? "is-active"
                                                        : "is-inactive"
                                                        }`}
                                                >
                                                    <span />
                                                    {active
                                                        ? "Active"
                                                        : "Inactive"}
                                                </span>
                                            </td>

                                            <td className="em-date">
                                                {employee.createdAt
                                                    ? new Date(
                                                        employee.createdAt
                                                    ).toLocaleDateString(
                                                        "en-IN",
                                                        {
                                                            day: "2-digit",
                                                            month: "short",
                                                            year: "numeric",
                                                        }
                                                    )
                                                    : "—"}
                                            </td>

                                            <td>
                                                <div className="em-actions">

                                                    <button
                                                        onClick={() =>
                                                            openEditModal(employee)
                                                        }
                                                        title="Edit employee"
                                                        aria-label={`Edit ${name}`}
                                                    >
                                                        <Pencil size={16} />
                                                    </button>

                                                    <button
                                                        onClick={() =>
                                                            handleToggleStatus(employee)
                                                        }
                                                        disabled={
                                                            actionLoading === employee._id
                                                        }
                                                        title={
                                                            active
                                                                ? "Deactivate employee"
                                                                : "Activate employee"
                                                        }
                                                        aria-label={`${active
                                                            ? "Deactivate"
                                                            : "Activate"
                                                            } ${name}`}
                                                    >
                                                        {active ? (
                                                            <UserX size={16} />
                                                        ) : (
                                                            <CheckCircle2 size={16} />
                                                        )}
                                                    </button>

                                                    {/* Resend setup email for every active employee */}
                                                    {active && (
                                                        <button
                                                            className="resend"
                                                            onClick={() =>
                                                                handleResendSetupEmail(employee)
                                                            }
                                                            disabled={
                                                                resendLoading === employee._id
                                                            }
                                                            title="Resend password setup email"
                                                            aria-label={`Resend setup email to ${name}`}
                                                        >
                                                            {resendLoading === employee._id ? (
                                                                <RefreshCw
                                                                    size={16}
                                                                    className="em-rotating"
                                                                />
                                                            ) : (
                                                                <Send size={16} />
                                                            )}
                                                        </button>
                                                    )}

                                                </div>
                                            </td>

                                        </tr>
                                    );
                                })}
                            </tbody>

                        </table>
                    </div>
                )}

            </section>

            {/* Add / Edit modal */}
            {modalOpen && (
                <div
                    className="em-modal-overlay"
                    data-lenis-prevent
                    style={{ touchAction: "pan-y" }}
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            closeModal();
                        }
                    }}
                >
                    <div className="em-modal">

                        {/* Modal Header */}
                        <div className="em-modal-header">
                            <div>
                                <span className="em-eyebrow">
                                    TEAM MANAGEMENT
                                </span>

                                <h3>
                                    {editingEmployee
                                        ? "Edit Employee"
                                        : "Add New Employee"}
                                </h3>

                                <p>
                                    {editingEmployee
                                        ? "Update employee information."
                                        : "Create an employee account. A secure password setup link will be sent to their email."}
                                </p>
                            </div>

                            <button
                                type="button"
                                className="em-modal-close"
                                onClick={closeModal}
                                disabled={saving}
                                aria-label="Close dialog"
                            >
                                <X size={19} />
                            </button>
                        </div>

                        {/* Form */}
                        <form
                            className="em-modal-form"
                            onSubmit={handleSubmit}
                        >

                            <div
                                className="em-modal-form-scroll"
                                data-lenis-prevent
                                style={{
                                    touchAction: "pan-y",
                                    WebkitOverflowScrolling: "touch",
                                }}
                            >
                                {error && (
                                    <div className="em-message error">
                                        <AlertCircle size={16} />
                                        {error}
                                    </div>
                                )}

                                <div className="em-form-grid">

                                    <label className="em-field em-field-full">
                                        Employee Name *

                                        <div className="em-input-wrap">
                                            <UserRound size={16} />

                                            <input
                                                name="name"
                                                value={form.name}
                                                onChange={handleChange}
                                                placeholder="Enter full name"
                                                required
                                            />
                                        </div>
                                    </label>

                                    <label className="em-field em-field-full">
                                        Email Address *

                                        <div className="em-input-wrap">
                                            <Mail size={16} />

                                            <input
                                                type="email"
                                                name="email"
                                                value={form.email}
                                                onChange={handleChange}
                                                placeholder="employee@example.com"
                                                required
                                                disabled={Boolean(editingEmployee)}
                                            />
                                        </div>
                                    </label>

                                    <label className="em-field">
                                        Department

                                        <input
                                            name="department"
                                            value={form.department}
                                            onChange={handleChange}
                                            placeholder="e.g. Development"
                                        />
                                    </label>

                                    <label className="em-field">
                                        Designation

                                        <input
                                            name="designation"
                                            value={form.designation}
                                            onChange={handleChange}
                                            placeholder="e.g. Frontend Developer"
                                        />
                                    </label>

                                </div>
                            </div>

                            {/* Fixed Footer Actions */}
                            <div className="em-modal-actions">

                                <button
                                    type="button"
                                    className="em-cancel-button"
                                    onClick={closeModal}
                                    disabled={saving}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    className="em-add-button"
                                    disabled={saving}
                                >
                                    {saving
                                        ? "Saving..."
                                        : editingEmployee
                                            ? "Save Changes"
                                            : "Create Employee"}
                                </button>

                            </div>

                        </form>
                    </div>
                </div>
            )}

        </div>
    );
}

export default Employees;
