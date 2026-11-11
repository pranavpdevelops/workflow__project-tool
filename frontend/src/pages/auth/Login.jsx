
import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";

import {
    Eye,
    EyeOff,
    Mail,
    Lock,
    ArrowRight,
    Zap,
    ShieldCheck,
    CheckCircle2,
} from "lucide-react";

import { useAuth } from "../../context/Authcontext";

function Login() {
    const navigate = useNavigate();

    const { login, user, loading: authLoading } = useAuth();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");

    if (authLoading) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-slate-50">
                <div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" />
            </div>
        );
    }

    if (user) {
        const role = String(user.role || "").toLowerCase();

        return (
            <Navigate
                to={role === "admin" ? "/admin" : "/employee"}
                replace
            />
        );
    }

    const handleSubmit = async (event) => {
        event.preventDefault();

        setError("");

        if (!email.trim() || !password) {
            setError("Please enter your email and password.");
            return;
        }

        try {
            setSubmitting(true);

            const loggedInUser = await login(
                email.trim(),
                password
            );

            const role = String(
                loggedInUser.role || ""
            ).toLowerCase();

            if (role === "admin") {
                navigate("/admin", { replace: true });
            } else if (role === "employee") {
                navigate("/employee", { replace: true });
            } else {
                setError("Your account has an unsupported role.");
            }
        } catch (error) {
            console.error("Login error:", error);

            setError(
                error.response?.data?.message ||
                error.message ||
                "Unable to login. Please check your credentials."
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="grid min-h-screen bg-[#F5F7FB] lg:grid-cols-2">

            {/* LEFT BRANDING SECTION */}
            <section className="relative hidden overflow-hidden bg-[#102A43] p-12 text-white lg:flex lg:flex-col lg:justify-between xl:p-16">

                <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-blue-500/20 blur-3xl" />

                <div className="absolute -bottom-40 -left-24 h-96 w-96 rounded-full bg-teal-400/20 blur-3xl" />

                <div className="relative z-10 flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-400 to-teal-400">
                        <Zap size={25} fill="white" />
                    </div>

                    <div>
                        <h1 className="text-2xl font-bold">
                            WorkFlow<span className="text-cyan-300">.</span>
                        </h1>
                        <p className="text-[10px] tracking-[0.2em] text-blue-200/60">
                            TEAM WORKSPACE
                        </p>
                    </div>
                </div>

                <div className="relative z-10 max-w-xl">
                    <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-4 py-2 text-xs text-blue-100">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-teal-300" />
                        Your workspace, reimagined
                    </span>

                    <h2 className="mt-8 text-4xl font-bold leading-tight xl:text-5xl">
                        Manage your team.
                        <span className="block bg-gradient-to-r from-sky-300 to-teal-300 bg-clip-text text-transparent">
                            Achieve more together.
                        </span>
                    </h2>

                    <p className="mt-6 max-w-md text-base leading-8 text-blue-100/70">
                        Bring your employees, projects, tasks and
                        communication together in one intelligent workspace.
                    </p>

                    <div className="mt-10 space-y-5">
                        {[
                            "Organize projects and team activities",
                            "Track tasks and employee progress",
                            "Stay connected with real-time updates",
                        ].map((feature) => (
                            <div
                                key={feature}
                                className="flex items-center gap-3 text-sm text-blue-100/80"
                            >
                                <CheckCircle2
                                    size={19}
                                    className="shrink-0 text-teal-300"
                                />
                                {feature}
                            </div>
                        ))}
                    </div>
                </div>

                <div className="relative z-10 flex items-center gap-2 text-xs text-blue-200/50">
                    <ShieldCheck size={16} />
                    Secure workspace for your organization
                </div>
            </section>

            {/* RIGHT LOGIN SECTION */}
            <section className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-10">

                <div className="w-full max-w-md animate-fade-up">

                    {/* MOBILE BRANDING */}
                    <div className="mb-10 flex items-center justify-center gap-3 lg:hidden">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-teal-400 text-white">
                            <Zap size={23} fill="white" />
                        </div>

                        <h1 className="text-2xl font-bold text-slate-900">
                            WorkFlow<span className="text-teal-500">.</span>
                        </h1>
                    </div>

                    <div className="mb-9">
                        <span className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600">
                            Welcome back
                        </span>

                        <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                            Sign in to WorkFlow
                        </h2>

                        <p className="mt-3 text-sm leading-6 text-slate-500">
                            Enter your account details to access your workspace.
                        </p>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-5">

                        {/* EMAIL */}
                        <div>
                            <label
                                htmlFor="email"
                                className="mb-2 block text-sm font-semibold text-slate-700"
                            >
                                Email address
                            </label>

                            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 transition focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-500/10">
                                <Mail size={18} className="shrink-0 text-slate-400" />

                                <input
                                    id="email"
                                    type="email"
                                    value={email}
                                    onChange={(event) => setEmail(event.target.value)}
                                    placeholder="admin@example.com"
                                    autoComplete="username"
                                    required
                                    className="h-12 w-full bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400"
                                />
                            </div>
                        </div>

                        {/* PASSWORD */}
                        <div>
                            <div className="mb-2 flex items-center justify-between">
                                <label
                                    htmlFor="password"
                                    className="text-sm font-semibold text-slate-700"
                                >
                                    Password
                                </label>
                            </div>

                            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 transition focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-500/10">
                                <Lock size={18} className="shrink-0 text-slate-400" />

                                <input
                                    id="password"
                                    type={showPassword ? "text" : "password"}
                                    value={password}
                                    onChange={(event) => setPassword(event.target.value)}
                                    placeholder="Enter your password"
                                    autoComplete="current-password"
                                    required
                                    className="h-12 w-full bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400"
                                />

                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="shrink-0 text-slate-400 transition hover:text-blue-600"
                                    aria-label={
                                        showPassword ? "Hide password" : "Show password"
                                    }
                                >
                                    {showPassword ? (
                                        <EyeOff size={19} />
                                    ) : (
                                        <Eye size={19} />
                                    )}
                                </button>
                            </div>
                        </div>

                        {/* ERROR MESSAGE */}
                        {error && (
                            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
                                {error}
                            </div>
                        )}

                        {/* LOGIN BUTTON */}
                        <button
                            type="submit"
                            disabled={submitting}
                            className="group flex h-13 w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-blue-200 transition duration-300 hover:-translate-y-0.5 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {submitting ? (
                                <>
                                    <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                                    Signing in...
                                </>
                            ) : (
                                <>
                                    Sign in to your workspace
                                    <ArrowRight
                                        size={18}
                                        className="transition-transform group-hover:translate-x-1"
                                    />
                                </>
                            )}
                        </button>
                    </form>

                    <div className="mt-9 border-t border-slate-200 pt-6 text-center">
                        <p className="text-xs leading-6 text-slate-400">
                            Secure access provided by your organization.
                            <br />
                            Contact your administrator if you need account assistance.
                        </p>
                    </div>

                    <p className="mt-8 text-center text-xs text-slate-400">
                        © 2026 WorkFlow. All rights reserved.
                    </p>
                </div>
            </section>
        </div>
    );
}

export default Login;
