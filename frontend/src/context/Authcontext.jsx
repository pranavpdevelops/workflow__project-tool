
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useState,
} from "react";

import authService from "../services/authService";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    // Clear local authentication state
    const clearAuthSession = useCallback(() => {
        localStorage.removeItem("workflow_token");
        localStorage.removeItem("workflow_user");

        setUser(null);
    }, []);

    // Fetch currently logged-in user
    const fetchCurrentUser = useCallback(async () => {
        const token = localStorage.getItem("workflow_token");

        if (!token) {
            setUser(null);
            setLoading(false);
            return null;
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

            return currentUser;
        } catch (error) {
            console.error(
                "Failed to fetch current user:",
                error.message
            );

            clearAuthSession();

            return null;
        } finally {
            setLoading(false);
        }
    }, [clearAuthSession]);

    useEffect(() => {
        fetchCurrentUser();
    }, [fetchCurrentUser]);

    // Login
    const login = async (email, password) => {
        setLoading(true);

        try {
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
                throw new Error("Invalid login response");
            }

            localStorage.setItem("workflow_token", token);
            setUser(loggedInUser);

            return loggedInUser;
        } catch (error) {
            clearAuthSession();
            throw error;
        } finally {
            setLoading(false);
        }
    };

    // Update user profile
    const updateUserProfile = async (profileData) => {
        const response = await authService.updateProfile(
            profileData
        );

        const updatedUser =
            response.user ||
            response.data?.user;

        if (!updatedUser) {
            throw new Error("Invalid profile update response");
        }

        setUser(updatedUser);

        return updatedUser;
    };

    // Change current user's password
    const changePassword = async (passwordData) => {
        const response = await authService.changePassword(
            passwordData
        );

        if (!response.success) {
            throw new Error(
                response.message || "Password change failed."
            );
        }

        // Backend has already revoked all active sessions.
        // Clear local authentication without another API request.
        clearAuthSession();

        return response;
    };

    // Logout
    const logout = async () => {
        try {
            await authService.logout();
        } catch (error) {
            console.error(
                "Logout API error:",
                error.message
            );
        } finally {
            clearAuthSession();
        }
    };

    const value = {
        user,
        loading,
        isAuthenticated: Boolean(user),
        login,
        logout,
        fetchCurrentUser,
        updateUserProfile,
        changePassword,
        clearAuthSession,
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error(
            "useAuth must be used inside AuthProvider"
        );
    }

    return context;
}
