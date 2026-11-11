
import { generateAIResponse } from "../services/aiService.js";

// Send a message to WorkFlow AI
export const chatWithAI = async (req, res, next) => {
    try {
        const { message, history = [] } = req.body;

        // Validate message
        if (!message || typeof message !== "string" || !message.trim()) {
            return res.status(400).json({
                success: false,
                message: "Please enter a message.",
            });
        }

        if (message.length > 4000) {
            return res.status(400).json({
                success: false,
                message: "Message cannot exceed 4000 characters.",
            });
        }

        // Validate conversation history
        if (!Array.isArray(history) || history.length > 10) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation history.",
            });
        }

        const validHistory = history.filter(
            (item) =>
                item &&
                ["user", "assistant"].includes(item.role) &&
                typeof item.content === "string"
        );

        // Generate Gemini response
        const reply = await generateAIResponse(
            message.trim(),
            validHistory,
            req.user.role
        );

        return res.status(200).json({
            success: true,
            reply,
        });
    } catch (error) {
        next(error);
    }
};
