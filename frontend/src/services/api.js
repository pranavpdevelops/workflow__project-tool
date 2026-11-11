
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

// Attach JWT token to every authenticated request
api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem("workflow_token");

        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }

        return config;
    },
    (error) => Promise.reject(error)
);

// Handle expired or invalid authentication
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            const isLoginRequest = error.config?.url?.includes("/auth/login");

            if (!isLoginRequest) {
                localStorage.removeItem("workflow_token");
            }
        }

        return Promise.reject(error);
    }
);

export default api;
