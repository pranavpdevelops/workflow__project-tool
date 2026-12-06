
import api from "./api";

const authService = {
    // Admin and Employee login
    login: async (credentials) => {
        const response = await api.post(
            "/auth/login",
            credentials
        );

        return response.data;
    },

    // Get currently logged-in user
    getMe: async () => {
        const response = await api.get("/auth/me");

        return response.data;
    },

    // Update current user's profile
    updateProfile: async (profileData) => {
        const response = await api.put(
            "/auth/profile",
            profileData
        );

        return response.data;
    },

    // Change current user's password
    changePassword: async (passwordData) => {
        const response = await api.put(
            "/auth/change-password",
            passwordData
        );

        return response.data;
    },

    // Logout
    logout: async () => {
        const response = await api.post("/auth/logout");

        return response.data;
    },
};

export default authService;
