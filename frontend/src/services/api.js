
import axios from "axios";

const api = axios.create({
    baseURL:
        import.meta.env.VITE_API_URL ||
        "http://localhost:5000/api",

    headers: {
        "Content-Type": "application/json",
    },

    timeout: 20000,
});

// ========================================
// REQUEST INTERCEPTOR
// ========================================

api.interceptors.request.use(
    (config) => {
        try {
            const token = localStorage.getItem("workflow_token");

            if (token) {
                config.headers.Authorization = `Bearer ${token}`;
            }
        } catch (error) {
            if (import.meta.env.DEV) {
                console.error("Unable to access authentication storage.");
            }
        }

        return config;
    },
    (error) => Promise.reject(error)
);

// ========================================
// RESPONSE INTERCEPTOR
// ========================================

api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (import.meta.env.DEV) {
            console.error("API ERROR:", {
                url: error.config?.url,
                status: error.response?.status,
                message: error.response?.data?.message || error.message,
            });
        }

        // 401: Authentication failed or session expired.
        // Keep the token here; let the authentication flow handle logout.

        // 403: User is authenticated but does not have permission.
        // Do not log the user out.

        return Promise.reject(error);
    }
);

export default api;
