
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/Authcontext";

function ProtectedRoute({ allowedRoles }) {
    const { user, loading } = useAuth();

    // Wait until authentication is checked
    if (loading) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-[#F5F7FB]">
                <div className="text-center">
                    <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" />

                    <p className="mt-4 text-sm font-medium text-slate-500">
                        Checking authentication...
                    </p>
                </div>
            </div>
        );
    }

    // Redirect unauthenticated users
    if (!user) {
        return <Navigate to="/login" replace />;
    }

    // Normalize roles
    const userRole = String(user.role || "").toLowerCase();

    const permittedRoles = allowedRoles?.map((role) =>
        String(role).toLowerCase()
    );

    // Check role permission
    if (
        permittedRoles &&
        !permittedRoles.includes(userRole)
    ) {
        return <Navigate to="/" replace />;
    }

    return <Outlet />;
}

export default ProtectedRoute;
