
import { useEffect, useState, useRef } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { gsap } from "gsap";
import Lenis from "lenis";

import Sidebar from "./Sidebar";
import Topbar from "./Topbar";
import { useAuth } from "../../context/Authcontext";

import "./Layout.css";

function AppLayout({ role }) {
    const { user, logout } = useAuth();

    const navigate = useNavigate();
    const location = useLocation();

    const [sidebarOpen, setSidebarOpen] = useState(false);
    const lenisRef = useRef(null);

    const pageTitle = (() => {
        const segment = location.pathname.split("/").filter(Boolean).pop();

        if (!segment || segment === "admin" || segment === "employee") {
            return "Dashboard";
        }

        return segment
            .split("-")
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
            .join(" ");
    })();

    // Lenis only on desktop
    useEffect(() => {
        const mediaQuery = window.matchMedia("(min-width: 761px)");

        let lenis;
        let animationFrameId;

        const initializeLenis = () => {
            if (!mediaQuery.matches || lenis) return;

            lenis = new Lenis({
                duration: 1.1,
                smoothWheel: true,
            });

            lenisRef.current = lenis;

            const animate = (time) => {
                lenis?.raf(time);
                animationFrameId = requestAnimationFrame(animate);
            };

            animationFrameId = requestAnimationFrame(animate);
        };

        const destroyLenis = () => {
            if (animationFrameId) {
                cancelAnimationFrame(animationFrameId);
            }

            lenis?.destroy();
            lenis = null;
            lenisRef.current = null;
        };

        initializeLenis();

        mediaQuery.addEventListener("change", () => {
            destroyLenis();
            initializeLenis();
        });

        return () => {
            destroyLenis();
            mediaQuery.removeEventListener("change", initializeLenis);
        };
    }, []);

    // Lock background scrolling when sidebar is open
    useEffect(() => {
        if (!sidebarOpen) return;

        const oldBodyOverflow = document.body.style.overflow;
        const oldHtmlOverflow = document.documentElement.style.overflow;

        document.body.style.overflow = "hidden";
        document.documentElement.style.overflow = "hidden";

        lenisRef.current?.stop();

        return () => {
            document.body.style.overflow = oldBodyOverflow;
            document.documentElement.style.overflow = oldHtmlOverflow;

            lenisRef.current?.start();
        };
    }, [sidebarOpen]);

    // Close after navigation
    useEffect(() => {
        setSidebarOpen(false);
    }, [location.pathname]);

    // GSAP animation
    useEffect(() => {
        const context = gsap.context(() => {
            gsap.fromTo(
                ".wf-page-content",
                { opacity: 0, y: 14 },
                {
                    opacity: 1,
                    y: 0,
                    duration: 0.55,
                    ease: "power2.out",
                }
            );
        });

        return () => context.revert();
    }, [location.pathname]);

    const handleLogout = async () => {
        try {
            await logout();
        } catch (error) {
            console.error("Logout failed:", error);
        } finally {
            navigate("/login", { replace: true });
        }
    };

    return (
        <div className="wf-app-shell">
            {sidebarOpen && (
                <div
                    className="wf-sidebar-overlay"
                    onClick={() => setSidebarOpen(false)}
                    aria-hidden="true"
                />
            )}

            <Sidebar
                role={role}
                open={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
            />

            <div className="wf-main-layout">
                <Topbar
                    user={user}
                    role={role}
                    pageTitle={pageTitle}
                    sidebarOpen={sidebarOpen}
                    onMenuClick={() => setSidebarOpen(true)}
                    onLogout={handleLogout}
                />

                <main className="wf-dashboard-content wf-page-content">
                    <Outlet />
                </main>

                <footer className="wf-app-footer">
                    <span>© {new Date().getFullYear()} WorkFlow</span>
                    <span>Built for better teamwork.</span>
                </footer>
            </div>
        </div>
    );
}

export default AppLayout;
