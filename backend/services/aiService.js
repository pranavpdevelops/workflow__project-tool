
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
});

const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

export const generateAIResponse = async (message, history = [], userRole = "employee") => {
    try {
        const contents = [
            ...history.slice(-10).map((item) => ({
                role: item.role === "assistant" ? "model" : "user",
                parts: [{ text: item.content }],
            })),
            {
                role: "user",
                parts: [{ text: message }],
            },
        ];

        const response = await ai.models.generateContent({
            model: MODEL,
            contents,
            config: {
                systemInstruction: `
                    You are WorkFlow AI Assistant, an assistant inside
                    an Employee and Project Management System.

                    The current user's role is ${userRole}.

                    Help users with:
                    - Project management
                    - Task planning and organization
                    - Productivity improvement
                    - Team collaboration
                    - Software development questions
                    - Work-related problem solving

                    Give clear, beginner-friendly and practical answers.

                    Do not claim to access actual project or employee
                    database records unless that information is provided
                    in the conversation.
                `,
            },
        });

        return response.text || "Sorry, I couldn't generate a response.";
    } catch (error) {
        console.error("Gemini AI Service Error:", error);
        throw new Error("Unable to generate AI response. Please try again.");
    }
};
