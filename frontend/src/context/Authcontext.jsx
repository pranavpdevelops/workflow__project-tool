
import {
    createContext,
    useContext,
    useEffect,
    useState,
} from "react";

import authService from "../services/authService";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    // Check existing login when application starts
    const fetchCurrentUser = async () => {
        const token = localStorage.getItem("workflow_token");

        if (!token) {
            setUser(null);
            setLoading(false);
            return;
        }

        try {
            const response = await authService.getMe();

            const currentUser =
                response.user ||
                response.data?.user ||
                response.data ||
                null;

            if (!currentUser) {
                throw new Error("Invalid user response");
            }

            setUser(currentUser);
        } catch (error) {
            console.error("Authentication check failed:", error);

            localStorage.removeItem("workflow_token");
            setUser(null);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCurrentUser();
    }, []);

    // Login
    const login = async (email, password) => {
        const response = await authService.login({
            email,
            password,
        });

        const token =
            response.token ||
            response.data?.token;

        const loggedInUser =
            response.user ||
            response.data?.user;

        if (!token || !loggedInUser) {
            throw new Error(
                response.message || "Invalid login response from server"
            );
        }

        localStorage.setItem("workflow_token", token);

        setUser(loggedInUser);

        return loggedInUser;
    };

    // Logout
    const logout = async () => {
        try {
            await authService.logout();
        } catch (error) {
            console.error("Logout request failed:", error);
        } finally {
            localStorage.removeItem("workflow_token");
            setUser(null);
        }
    };

    const value = {
        user,
        loading,
        isAuthenticated: Boolean(user),
        login,
        logout,
        fetchCurrentUser,
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
}

// Custom authentication hook
export function useAuth() {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error(
            "useAuth must be used inside AuthProvider"
        );
    }

    return context;
}
