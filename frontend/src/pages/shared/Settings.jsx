
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    UserRound,
    ShieldCheck,
    Palette,
    Bell,
    Monitor,
    Sun,
    Moon,
    Check,
    Settings as SettingsIcon,
    LogIn,
    LogOut,
    Mail,
    Shield,
    AlertTriangle,
    Save,
    Building2,
    BriefcaseBusiness,
    Eye,
    EyeOff,
    LockKeyhole,
} from "lucide-react";

import { useTheme } from "../../context/ThemeContext";
import { useAuth } from "../../context/Authcontext";
import "./Settings.css";

const settingsMenu = [
    { id: "profile", label: "Profile", icon: UserRound },
    { id: "security", label: "Security", icon: ShieldCheck },
    { id: "appearance", label: "Appearance", icon: Palette },
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "account", label: "Login & Account", icon: LogIn },
];

const defaultNotifications = {
    taskUpdates: true,
    projectUpdates: true,
    bugUpdates: true,
    emailNotifications: true,
};

function getSavedNotifications() {
    try {
        const saved = localStorage.getItem(
            "workflow_notification_preferences"
        );

        if (!saved) return defaultNotifications;

        const parsed = JSON.parse(saved);

        return {
            ...defaultNotifications,
            ...parsed,
        };
    } catch {
        return defaultNotifications;
    }
}

function Settings() {
    const [activeSection, setActiveSection] = useState("profile");

    const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
    const [loggingOut, setLoggingOut] = useState(false);

    // PROFILE STATES
    const [profileName, setProfileName] = useState("");
    const [savingProfile, setSavingProfile] = useState(false);
    const [profileMessage, setProfileMessage] = useState("");
    const [profileError, setProfileError] = useState("");

    // PASSWORD STATES
    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [showCurrentPassword, setShowCurrentPassword] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const [changingPassword, setChangingPassword] = useState(false);
    const [passwordError, setPasswordError] = useState("");

    // NOTIFICATION STATES
    const [notifications, setNotifications] = useState(
        getSavedNotifications
    );

    const { theme, setTheme } = useTheme();

    const {
        user,
        logout,
        updateUserProfile,
        changePassword,
    } = useAuth();

    const navigate = useNavigate();

    const userRole = user?.role || "user";
    const userEmail = user?.email || "Email unavailable";
    const userName =
        user?.name || user?.fullName || "WorkFlow User";

    // ========================================
    // PROFILE
    // ========================================

    useEffect(() => {
        setProfileName(user?.name || "");
    }, [user?.name]);

    const handleProfileUpdate = async (event) => {
        event.preventDefault();

        if (savingProfile) return;

        const trimmedName = profileName.trim();

        setProfileMessage("");
        setProfileError("");

        if (!trimmedName) {
            setProfileError("Name cannot be empty.");
            return;
        }

        if (trimmedName.length > 100) {
            setProfileError("Name cannot exceed 100 characters.");
            return;
        }

        if (trimmedName === user?.name) {
            setProfileMessage("Your profile is already up to date.");
            return;
        }

        setSavingProfile(true);

        try {
            await updateUserProfile({
                name: trimmedName,
            });

            setProfileMessage(
                "Your profile has been updated successfully."
            );
        } catch (error) {
            setProfileError(
                error.response?.data?.message ||
                error.message ||
                "Unable to update your profile. Please try again."
            );
        } finally {
            setSavingProfile(false);
        }
    };

    // ========================================
    // CHANGE PASSWORD
    // ========================================

    const resetPasswordForm = () => {
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");

        setShowCurrentPassword(false);
        setShowNewPassword(false);
        setShowConfirmPassword(false);
    };

    const handlePasswordChange = async (event) => {
        event.preventDefault();

        if (changingPassword) return;

        setPasswordError("");

        if (!currentPassword || !newPassword || !confirmPassword) {
            setPasswordError(
                "Please complete all password fields."
            );
            return;
        }

        if (newPassword.length < 8) {
            setPasswordError(
                "Password must contain at least 8 characters."
            );
            return;
        }

        if (new TextEncoder().encode(newPassword).length > 72) {
            setPasswordError(
                "Password must not exceed 72 UTF-8 bytes."
            );
            return;
        }

        if (!/[A-Z]/.test(newPassword)) {
            setPasswordError(
                "Include at least one uppercase letter."
            );
            return;
        }

        if (!/[a-z]/.test(newPassword)) {
            setPasswordError(
                "Include at least one lowercase letter."
            );
            return;
        }

        if (!/[0-9]/.test(newPassword)) {
            setPasswordError(
                "Include at least one number."
            );
            return;
        }

        if (!/[^A-Za-z0-9]/.test(newPassword)) {
            setPasswordError(
                "Include at least one special character."
            );
            return;
        }

        if (newPassword !== confirmPassword) {
            setPasswordError(
                "New password and confirmation password do not match."
            );
            return;
        }

        if (currentPassword === newPassword) {
            setPasswordError(
                "Your new password must be different from your current password."
            );
            return;
        }

        setChangingPassword(true);

        try {
            const response = await changePassword({
                currentPassword,
                newPassword,
            });

            resetPasswordForm();

            navigate("/login", {
                replace: true,
                state: {
                    message:
                        response?.message ||
                        "Password changed successfully. Please log in again.",
                },
            });
        } catch (error) {
            setPasswordError(
                error.response?.data?.message ||
                error.message ||
                "Unable to change your password. Please try again."
            );
        } finally {
            setChangingPassword(false);
        }
    };

    // ========================================
    // NOTIFICATION PREFERENCES
    // ========================================

    const updateNotification = (key) => {
        const updated = {
            ...notifications,
            [key]: !notifications[key],
        };

        setNotifications(updated);

        try {
            localStorage.setItem(
                "workflow_notification_preferences",
                JSON.stringify(updated)
            );
        } catch {
            console.error(
                "Unable to save notification preferences."
            );
        }
    };

    // ========================================
    // LOGOUT
    // ========================================

    const handleLogout = async () => {
        if (loggingOut) return;

        setLoggingOut(true);

        try {
            await logout();
            navigate("/login", { replace: true });
        } finally {
            setLoggingOut(false);
            setShowLogoutConfirm(false);
        }
    };

    // ========================================
    // SETTINGS CONTENT
    // ========================================

    const renderContent = () => {
        switch (activeSection) {
            // ========================================
            // PROFILE
            // ========================================

            case "profile":
                return (
                    <div className="settings-section-content">
                        <div className="settings-section-heading">
                            <h2>Profile Settings</h2>
                            <p>
                                Manage your personal account information.
                            </p>
                        </div>

                        <div className="settings-profile-card">
                            <div className="settings-profile-avatar">
                                <UserRound size={30} />
                            </div>

                            <div className="settings-profile-identity">
                                <strong>{userName}</strong>
                                <span>
                                    {userRole.toUpperCase()} ACCOUNT
                                </span>
                            </div>
                        </div>

                        <form
                            className="settings-profile-form"
                            onSubmit={handleProfileUpdate}
                        >
                            <div className="settings-profile-field">
                                <label htmlFor="settings-profile-name">
                                    Full Name
                                </label>

                                <input
                                    id="settings-profile-name"
                                    type="text"
                                    value={profileName}
                                    onChange={(event) => {
                                        setProfileName(event.target.value);
                                        setProfileMessage("");
                                        setProfileError("");
                                    }}
                                    placeholder="Enter your full name"
                                    maxLength={100}
                                    disabled={savingProfile}
                                />
                            </div>

                            <div className="settings-profile-field">
                                <label htmlFor="settings-profile-email">
                                    Email Address
                                </label>

                                <input
                                    id="settings-profile-email"
                                    type="email"
                                    value={userEmail}
                                    readOnly
                                />

                                <span className="settings-profile-hint">
                                    Email address cannot be changed here.
                                </span>
                            </div>

                            <div className="settings-profile-details">
                                <div className="settings-profile-detail">
                                    <Building2 size={19} />

                                    <div>
                                        <span>Department</span>
                                        <strong>
                                            {user?.department || "Not specified"}
                                        </strong>
                                    </div>
                                </div>

                                <div className="settings-profile-detail">
                                    <BriefcaseBusiness size={19} />

                                    <div>
                                        <span>Designation</span>
                                        <strong>
                                            {user?.designation || "Not specified"}
                                        </strong>
                                    </div>
                                </div>
                            </div>

                            {profileMessage && (
                                <div
                                    className="settings-profile-message success"
                                    role="status"
                                >
                                    <Check size={17} />
                                    {profileMessage}
                                </div>
                            )}

                            {profileError && (
                                <div
                                    className="settings-profile-message error"
                                    role="alert"
                                >
                                    <AlertTriangle size={17} />
                                    {profileError}
                                </div>
                            )}

                            <div className="settings-profile-actions">
                                <button
                                    type="submit"
                                    className="settings-profile-save"
                                    disabled={savingProfile}
                                >
                                    <Save size={17} />
                                    {savingProfile
                                        ? "Saving..."
                                        : "Save Changes"}
                                </button>
                            </div>
                        </form>
                    </div>
                );

            // ========================================
            // SECURITY
            // ========================================

            case "security":
                return (
                    <div className="settings-section-content">
                        <div className="settings-section-heading">
                            <h2>Security Settings</h2>
                            <p>
                                Change your password and protect your account.
                            </p>
                        </div>

                        <div className="settings-info-card">
                            <div className="settings-info-icon">
                                <ShieldCheck size={22} />
                            </div>

                            <div>
                                <strong>Password security</strong>
                                <p>
                                    Changing your password will log out your
                                    account from all active devices. You will
                                    need to log in again.
                                </p>
                            </div>
                        </div>

                        <form
                            className="settings-password-form"
                            onSubmit={handlePasswordChange}
                        >
                            {/* CURRENT PASSWORD */}

                            <div className="settings-password-field">
                                <label htmlFor="current-password">
                                    Current Password
                                </label>

                                <div className="settings-password-input-wrap">
                                    <LockKeyhole size={18} />

                                    <input
                                        id="current-password"
                                        type={
                                            showCurrentPassword
                                                ? "text"
                                                : "password"
                                        }
                                        value={currentPassword}
                                        onChange={(event) => {
                                            setCurrentPassword(event.target.value);
                                            setPasswordError("");
                                        }}
                                        placeholder="Enter your current password"
                                        autoComplete="current-password"
                                        disabled={changingPassword}
                                    />

                                    <button
                                        type="button"
                                        className="settings-password-visibility"
                                        onClick={() =>
                                            setShowCurrentPassword(
                                                (previous) => !previous
                                            )
                                        }
                                        aria-label={
                                            showCurrentPassword
                                                ? "Hide current password"
                                                : "Show current password"
                                        }
                                    >
                                        {showCurrentPassword
                                            ? <EyeOff size={19} />
                                            : <Eye size={19} />}
                                    </button>
                                </div>
                            </div>

                            {/* NEW PASSWORD */}

                            <div className="settings-password-field">
                                <label htmlFor="new-password">
                                    New Password
                                </label>

                                <div className="settings-password-input-wrap">
                                    <LockKeyhole size={18} />

                                    <input
                                        id="new-password"
                                        type={
                                            showNewPassword
                                                ? "text"
                                                : "password"
                                        }
                                        value={newPassword}
                                        onChange={(event) => {
                                            setNewPassword(event.target.value);
                                            setPasswordError("");
                                        }}
                                        placeholder="Enter your new password"
                                        autoComplete="new-password"
                                        disabled={changingPassword}
                                    />

                                    <button
                                        type="button"
                                        className="settings-password-visibility"
                                        onClick={() =>
                                            setShowNewPassword(
                                                (previous) => !previous
                                            )
                                        }
                                        aria-label={
                                            showNewPassword
                                                ? "Hide new password"
                                                : "Show new password"
                                        }
                                    >
                                        {showNewPassword
                                            ? <EyeOff size={19} />
                                            : <Eye size={19} />}
                                    </button>
                                </div>

                            </div>

                            {/* CONFIRM PASSWORD */}

                            <div className="settings-password-field">
                                <label htmlFor="confirm-password">
                                    Confirm New Password
                                </label>

                                <div className="settings-password-input-wrap">
                                    <LockKeyhole size={18} />

                                    <input
                                        id="confirm-password"
                                        type={
                                            showConfirmPassword
                                                ? "text"
                                                : "password"
                                        }
                                        value={confirmPassword}
                                        onChange={(event) => {
                                            setConfirmPassword(event.target.value);
                                            setPasswordError("");
                                        }}
                                        placeholder="Confirm your new password"
                                        autoComplete="new-password"
                                        disabled={changingPassword}
                                    />

                                    <button
                                        type="button"
                                        className="settings-password-visibility"
                                        onClick={() =>
                                            setShowConfirmPassword(
                                                (previous) => !previous
                                            )
                                        }
                                        aria-label={
                                            showConfirmPassword
                                                ? "Hide confirmation password"
                                                : "Show confirmation password"
                                        }
                                    >
                                        {showConfirmPassword
                                            ? <EyeOff size={19} />
                                            : <Eye size={19} />}
                                    </button>
                                </div>
                            </div>

                            {/* PASSWORD ERROR */}

                            {passwordError && (
                                <div
                                    className="settings-profile-message error"
                                    role="alert"
                                >
                                    <AlertTriangle size={17} />
                                    {passwordError}
                                </div>
                            )}

                            {/* SUBMIT */}

                            <div className="settings-password-actions">
                                <button
                                    type="submit"
                                    className="settings-profile-save"
                                    disabled={changingPassword}
                                >
                                    <ShieldCheck size={18} />

                                    {changingPassword
                                        ? "Changing Password..."
                                        : "Change Password"}
                                </button>
                            </div>
                        </form>
                    </div>
                );

            // ========================================
            // APPEARANCE
            // ========================================

            case "appearance":
                return (
                    <div className="settings-section-content">
                        <div className="settings-section-heading">
                            <h2>Appearance</h2>
                            <p>
                                Customize how your WorkFlow workspace looks.
                            </p>
                        </div>

                        <div className="settings-setting-row">
                            <div className="settings-setting-info">
                                <div className="settings-setting-icon">
                                    <Monitor size={20} />
                                </div>

                                <div>
                                    <strong>Theme preference</strong>
                                    <p>
                                        Choose your preferred application theme.
                                    </p>
                                </div>
                            </div>

                            <span className="settings-current-theme">
                                {theme === "dark" ? "Dark mode" : "Light mode"}
                            </span>
                        </div>

                        <div className="settings-theme-options">
                            <button
                                type="button"
                                className={`settings-theme-card ${theme === "light" ? "selected" : ""}`}
                                onClick={() => setTheme("light")}
                            >
                                <div className="settings-theme-preview light-preview">
                                    <div className="preview-sidebar" />
                                    <div className="preview-content">
                                        <span />
                                        <span />
                                        <span />
                                    </div>
                                </div>

                                <div className="settings-theme-label">
                                    <Sun size={18} />
                                    <strong>Light mode</strong>
                                    {theme === "light" && <Check size={17} />}
                                </div>
                            </button>

                            <button
                                type="button"
                                className={`settings-theme-card ${theme === "dark" ? "selected" : ""}`}
                                onClick={() => setTheme("dark")}
                            >
                                <div className="settings-theme-preview dark-preview">
                                    <div className="preview-sidebar" />
                                    <div className="preview-content">
                                        <span />
                                        <span />
                                        <span />
                                    </div>
                                </div>

                                <div className="settings-theme-label">
                                    <Moon size={18} />
                                    <strong>Dark mode</strong>
                                    {theme === "dark" && <Check size={17} />}
                                </div>
                            </button>
                        </div>
                    </div>
                );

            // ========================================
            // NOTIFICATIONS
            // ========================================

            case "notifications":
                return (
                    <div className="settings-section-content">
                        <div className="settings-section-heading">
                            <h2>Notification Settings</h2>
                            <p>
                                Choose which notification preferences you want.
                            </p>
                        </div>

                        {[
                            {
                                key: "taskUpdates",
                                title: "Task updates",
                                description: "Receive updates about assigned tasks.",
                            },
                            {
                                key: "projectUpdates",
                                title: "Project updates",
                                description: "Receive notifications about project changes.",
                            },
                            {
                                key: "bugUpdates",
                                title: "Bug report updates",
                                description: "Receive updates about reported bugs.",
                            },
                            {
                                key: "emailNotifications",
                                title: "Email notifications",
                                description: "Enable or disable your email preference.",
                            },
                        ].map((item) => (
                            <div
                                className="settings-notification-row"
                                key={item.key}
                            >
                                <div>
                                    <strong>{item.title}</strong>
                                    <p>{item.description}</p>
                                </div>

                                <button
                                    type="button"
                                    role="switch"
                                    aria-checked={Boolean(notifications[item.key])}
                                    aria-label={item.title}
                                    className={`settings-switch ${notifications[item.key] ? "enabled" : ""}`}
                                    onClick={() => updateNotification(item.key)}
                                >
                                    <span />
                                </button>
                            </div>
                        ))}

                        <p className="settings-local-note">
                            These preferences are currently saved in this
                            browser. Backend notification integration will
                            be added later.
                        </p>
                    </div>
                );

            // ========================================
            // LOGIN & ACCOUNT
            // ========================================

            case "account":
                return (
                    <div className="settings-section-content">
                        <div className="settings-section-heading">
                            <h2>Login & Account</h2>
                            <p>
                                View your login information and manage your
                                account session.
                            </p>
                        </div>

                        <div className="settings-account-card">
                            <div className="settings-account-avatar">
                                <UserRound size={30} />
                            </div>

                            <div className="settings-account-identity">
                                <strong>{userName}</strong>
                                <span>{userRole.toUpperCase()} ACCOUNT</span>
                            </div>
                        </div>

                        <div className="settings-account-details">
                            <div className="settings-account-detail">
                                <div className="settings-account-detail-icon">
                                    <Mail size={19} />
                                </div>

                                <div>
                                    <span>Login email</span>
                                    <strong>{userEmail}</strong>
                                </div>
                            </div>

                            <div className="settings-account-detail">
                                <div className="settings-account-detail-icon">
                                    <Shield size={19} />
                                </div>

                                <div>
                                    <span>Account role</span>
                                    <strong>
                                        {userRole.charAt(0).toUpperCase() +
                                            userRole.slice(1)}
                                    </strong>
                                </div>
                            </div>
                        </div>

                        <div className="settings-login-status">
                            <span className="settings-status-dot" />

                            <div>
                                <strong>Currently logged in</strong>
                                <p>
                                    Your WorkFlow account session is active.
                                </p>
                            </div>
                        </div>

                        <div className="settings-logout-section">
                            <div>
                                <strong>Logout from WorkFlow</strong>
                                <p>
                                    End your current session and return to
                                    the login page.
                                </p>
                            </div>

                            <button
                                type="button"
                                className="settings-logout-button"
                                onClick={() => setShowLogoutConfirm(true)}
                            >
                                <LogOut size={17} />
                                Logout
                            </button>
                        </div>
                    </div>
                );

            default:
                return null;
        }
    };

    // ========================================
    // MAIN UI
    // ========================================

    return (
        <div className="wf-settings-page">
            <div className="wf-settings-heading">
                <div>
                    <span>WORKSPACE PREFERENCES</span>
                    <h1>Settings</h1>
                    <p>
                        Manage your account and customize your workspace.
                    </p>
                </div>

                <div className="wf-settings-heading-icon">
                    <SettingsIcon size={25} />
                </div>
            </div>

            <div className="wf-settings-layout">
                <aside className="wf-settings-sidebar">
                    <p className="wf-settings-sidebar-label">GENERAL</p>

                    {settingsMenu.map((item) => {
                        const Icon = item.icon;

                        return (
                            <button
                                type="button"
                                key={item.id}
                                className={`wf-settings-nav-item ${activeSection === item.id ? "active" : ""}`}
                                onClick={() => setActiveSection(item.id)}
                            >
                                <Icon size={19} />
                                <span>{item.label}</span>
                            </button>
                        );
                    })}
                </aside>

                <main className="wf-settings-content">
                    {renderContent()}
                </main>
            </div>

            {/* LOGOUT CONFIRMATION */}

            {showLogoutConfirm && (
                <div
                    className="settings-logout-overlay"
                    onMouseDown={(event) => {
                        if (
                            event.target === event.currentTarget &&
                            !loggingOut
                        ) {
                            setShowLogoutConfirm(false);
                        }
                    }}
                >
                    <div
                        className="settings-logout-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="settings-logout-title"
                    >
                        <div className="settings-logout-warning-icon">
                            <AlertTriangle size={25} />
                        </div>

                        <h3 id="settings-logout-title">
                            Confirm Logout
                        </h3>

                        <p>
                            Are you sure you want to log out of your
                            WorkFlow account?
                        </p>

                        <div className="settings-logout-actions">
                            <button
                                type="button"
                                className="settings-logout-cancel"
                                disabled={loggingOut}
                                onClick={() => setShowLogoutConfirm(false)}
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                className="settings-logout-confirm"
                                disabled={loggingOut}
                                onClick={handleLogout}
                            >
                                <LogOut size={16} />
                                {loggingOut
                                    ? "Logging out..."
                                    : "Yes, Logout"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default Settings;
