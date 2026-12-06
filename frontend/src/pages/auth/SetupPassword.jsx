
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
    LockKeyhole,
    Eye,
    EyeOff,
    CheckCircle2,
    AlertCircle,
    LoaderCircle,
    ShieldCheck,
} from "lucide-react";

import api from "../../services/api";
import "./SetupPassword.css";

function SetupPassword() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();

    const token = searchParams.get("token");

    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState(false);

    // ========================================
    // PASSWORD REQUIREMENTS
    // ========================================

    const passwordRules = [
        {
            label: "At least 8 characters",
            valid: password.length >= 8,
        },
        {
            label: "One uppercase letter",
            valid: /[A-Z]/.test(password),
        },
        {
            label: "One lowercase letter",
            valid: /[a-z]/.test(password),
        },
        {
            label: "One number",
            valid: /[0-9]/.test(password),
        },
        {
            label: "One special character",
            valid: /[^A-Za-z0-9]/.test(password),
        },
        {
            label: "Maximum 72 UTF-8 bytes",
            valid: new TextEncoder().encode(password).length <= 72,
        },
    ];

    const isPasswordStrong = passwordRules.every(
        (rule) => rule.valid
    );

    const passwordsMatch =
        password.length > 0 &&
        password === confirmPassword;

    // ========================================
    // SUBMIT PASSWORD
    // ========================================

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        if (!token) {
            setError("Invalid setup link. Please contact your Admin.");
            return;
        }

        if (!isPasswordStrong) {
            setError("Please create a password that meets all requirements.");
            return;
        }

        if (!passwordsMatch) {
            setError("Passwords do not match.");
            return;
        }

        try {
            setLoading(true);

            const response = await api.post("/auth/setup-password", {
                token,
                password,
            });

            if (response.data?.success) {
                setSuccess(true);
                setPassword("");
                setConfirmPassword("");
            } else {
                setError(
                    response.data?.message ||
                    "Unable to set your password."
                );
            }
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to set your password. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    // ========================================
    // SUCCESS SCREEN
    // ========================================

    if (success) {
        return (
            <div className="wf-setup-page">
                <div className="wf-setup-card">

                    <div className="wf-setup-success-icon">
                        <CheckCircle2 size={38} />
                    </div>

                    <h1>Password Created!</h1>

                    <p>
                        Your WorkFlow employee account is ready.
                        Your email has been verified. You can now sign in
                        using your registered email and new password.
                    </p>

                    <button
                        type="button"
                        className="wf-setup-submit"
                        onClick={() => navigate("/login")}
                    >
                        Continue to Login
                    </button>

                </div>
            </div>
        );
    }

    // ========================================
    // MAIN SCREEN
    // ========================================

    return (
        <div className="wf-setup-page">
            <div className="wf-setup-card">

                {/* BRAND */}

                <div className="wf-setup-brand">
                    <div className="wf-setup-logo">
                        <LockKeyhole size={25} />
                    </div>

                    <span>WorkFlow</span>
                </div>

                {/* HEADING */}

                <div className="wf-setup-heading">
                    <div className="wf-setup-heading-icon">
                        <ShieldCheck size={25} />
                    </div>

                    <h1>Set Up Your Password</h1>

                    <p>
                        Welcome to WorkFlow! Create a secure password
                        to activate your employee account.
                    </p>
                </div>

                {/* ERROR */}

                {!token && (
                    <div className="wf-setup-error">
                        <AlertCircle size={18} />
                        Invalid setup link. Please contact your Admin.
                    </div>
                )}

                {error && (
                    <div className="wf-setup-error">
                        <AlertCircle size={18} />
                        {error}
                    </div>
                )}

                {/* FORM */}

                <form onSubmit={handleSubmit}>

                    {/* NEW PASSWORD */}

                    <div className="wf-setup-field">
                        <label>New Password</label>

                        <div className="wf-setup-input-wrapper">
                            <LockKeyhole size={18} />

                            <input
                                type={showPassword ? "text" : "password"}
                                placeholder="Enter your password"
                                value={password}
                                onChange={(e) => {
                                    setPassword(e.target.value);
                                    setError("");
                                }}
                                autoComplete="new-password"
                                required
                                disabled={!token || loading}
                            />

                            <button
                                type="button"
                                className="wf-setup-eye"
                                onClick={() =>
                                    setShowPassword(!showPassword)
                                }
                                aria-label={
                                    showPassword
                                        ? "Hide password"
                                        : "Show password"
                                }
                                disabled={loading}
                            >
                                {showPassword ? (
                                    <EyeOff size={18} />
                                ) : (
                                    <Eye size={18} />
                                )}
                            </button>
                        </div>

                        <small className="wf-setup-hint">
                            Minimum 8 characters, including uppercase,
                            lowercase, a number and a special character.
                        </small>
                    </div>

                    {/* CONFIRM PASSWORD */}

                    <div className="wf-setup-field">
                        <label>Confirm Password</label>

                        <div className="wf-setup-input-wrapper">
                            <LockKeyhole size={18} />

                            <input
                                type={
                                    showConfirmPassword
                                        ? "text"
                                        : "password"
                                }
                                placeholder="Confirm your password"
                                value={confirmPassword}
                                onChange={(e) => {
                                    setConfirmPassword(e.target.value);
                                    setError("");
                                }}
                                autoComplete="new-password"
                                required
                                disabled={!token || loading}
                            />

                            <button
                                type="button"
                                className="wf-setup-eye"
                                onClick={() =>
                                    setShowConfirmPassword(
                                        !showConfirmPassword
                                    )
                                }
                                aria-label={
                                    showConfirmPassword
                                        ? "Hide confirmation password"
                                        : "Show confirmation password"
                                }
                                disabled={loading}
                            >
                                {showConfirmPassword ? (
                                    <EyeOff size={18} />
                                ) : (
                                    <Eye size={18} />
                                )}
                            </button>
                        </div>

                        {confirmPassword && (
                            <small
                                className={`wf-setup-hint ${passwordsMatch
                                        ? "wf-password-match"
                                        : "wf-password-mismatch"
                                    }`}
                            >
                                {passwordsMatch
                                    ? "Passwords match."
                                    : "Passwords do not match."}
                            </small>
                        )}
                    </div>

                    {/* SUBMIT */}

                    <button
                        type="submit"
                        className="wf-setup-submit"
                        disabled={
                            !token ||
                            loading ||
                            !isPasswordStrong ||
                            !passwordsMatch
                        }
                    >
                        {loading ? (
                            <>
                                <LoaderCircle
                                    size={19}
                                    className="wf-setup-spinner"
                                />
                                Setting Password...
                            </>
                        ) : (
                            "Create Password"
                        )}
                    </button>

                </form>

                {/* FOOTER */}

                <div className="wf-setup-footer">
                    <ShieldCheck size={16} />
                    Your password is securely encrypted.
                </div>

                <p className="wf-setup-login-link">
                    Already have an account?{" "}
                    <Link to="/login">Sign in</Link>
                </p>

            </div>
        </div>
    );
}

export default SetupPassword;
