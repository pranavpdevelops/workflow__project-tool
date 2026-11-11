import axios from "axios";

const BACKEND_URL = import.meta.env.VITE_API_URL.replace(/\/api\/?$/, "");

export const checkBackendHealth = async () => {
    try {
        const response = await axios.get(`${BACKEND_URL}/`);

        return {
            success: true,
            message: response.data.message,
        };
    } catch (error) {
        console.error("Backend connection failed:", error.message);

        return {
            success: false,
            message: "Unable to connect to WorkFlow backend",
        };
    }
};