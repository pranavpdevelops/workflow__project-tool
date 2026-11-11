
import api from "./api";

const authService = {
    // Admin login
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

    // Logout
    logout: async () => {
        const response = await api.post("/auth/logout");

        return response.data;
    },
};

export default authService;
