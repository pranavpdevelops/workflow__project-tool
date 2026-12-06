
import { GoogleGenAI } from "@google/genai";

// ========================================
// CONFIGURATION
// ========================================

const API_KEY = process.env.GEMINI_API_KEY?.trim();

const PRIMARY_MODEL =
    process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";

const FALLBACK_MODEL =
    process.env.GEMINI_FALLBACK_MODEL?.trim() || "";

const GEMINI_TIMEOUT = 25000;

const MAX_RETRIES = 2;

const RETRY_DELAYS = [1000];

const ai = API_KEY
    ? new GoogleGenAI({
        apiKey: API_KEY,
        httpOptions: {
            timeout: GEMINI_TIMEOUT,
        },
    })
    : null;


// ========================================
// ERROR STATUS DETECTION
// ========================================

const getErrorStatus = (error) => {
    const possibleCodes = [
        error?.code,
        error?.statusCode,
        error?.response?.status,
        error?.status,
    ];

    for (const value of possibleCodes) {
        const numericValue = Number(value);

        if (
            value !== null &&
            value !== undefined &&
            value !== "" &&
            Number.isFinite(numericValue) &&
            numericValue >= 400 &&
            numericValue <= 599
        ) {
            return numericValue;
        }
    }

    const status = String(error?.status || "").toUpperCase();

    if (
        status === "RESOURCE_EXHAUSTED" ||
        status === "TOO_MANY_REQUESTS"
    ) return 429;

    if (status === "UNAVAILABLE") return 503;
    if (status === "INTERNAL") return 500;
    if (status === "INVALID_ARGUMENT") return 400;
    if (status === "NOT_FOUND") return 404;
    if (status === "PERMISSION_DENIED") return 403;
    if (status === "UNAUTHENTICATED") return 401;

    const message = String(error?.message || "").toLowerCase();

    if (
        message.includes("timeout") ||
        message.includes("timed out") ||
        message.includes("etimedout") ||
        message.includes("aborterror")
    ) return 504;

    if (
        message.includes("quota") ||
        message.includes("rate limit") ||
        message.includes("resource_exhausted")
    ) return 429;

    if (
        message.includes("unavailable") ||
        message.includes("overloaded")
    ) return 503;

    return 500;
};


// ========================================
// ERROR HELPERS
// ========================================

const isTemporaryError = (error) => {
    const status = getErrorStatus(error);

    if (status === 429) return false;

    return [408, 500, 502, 503, 504].includes(status);
};
const shouldUseFallback = (error) => {
    const status = getErrorStatus(error);

    return [404, 500, 502, 503, 504].includes(status);
};

const wait = (milliseconds) =>
    new Promise((resolve) => setTimeout(resolve, milliseconds));

const createServiceError = (message, statusCode) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};


const logGeminiError = (label, model, error) => {
    console.error(label, {
        model,
        status: error?.status,
        detectedStatus: getErrorStatus(error),
        code: error?.code,
        message: error?.message || "Unknown Gemini error",
        cause: error?.cause?.message,
        causeCode: error?.cause?.code,
        causeName: error?.cause?.name,
        stack: error?.stack,
    });
};



// ========================================
// CONVERSATION HISTORY
// ========================================

const buildConversationContents = (message, history) => {
    const contents = [];

    const validHistory = history
        .filter(
            (item) =>
                item &&
                typeof item.content === "string" &&
                item.content.trim()
        )
        .slice(-10);

    for (const item of validHistory) {
        let role;

        if (
            item.role === "assistant" ||
            item.role === "model"
        ) {
            role = "model";
        } else if (item.role === "user") {
            role = "user";
        } else {
            continue;
        }

        if (contents.length === 0 && role !== "user") {
            continue;
        }

        const text = item.content.trim();
        const previous = contents[contents.length - 1];

        if (previous && previous.role === role) {
            previous.parts[0].text += "\n" + text;
        } else {
            contents.push({
                role,
                parts: [{ text }],
            });
        }
    }

    const lastContent = contents[contents.length - 1];

    if (lastContent && lastContent.role === "user") {
        lastContent.parts[0].text += "\n" + message.trim();
    } else {
        contents.push({
            role: "user",
            parts: [{ text: message.trim() }],
        });
    }

    return contents;
};


// ========================================
// GEMINI REQUEST WITH LIMITED RETRIES
// ========================================

const generateWithRetry = async (model, contents, config) => {
    let lastError;

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
        try {
            console.log(
                `[AI] Request started: ${model} (${attempt}/${MAX_RETRIES})`
            );

            const response = await ai.models.generateContent({
                model,
                contents,
                config,
            });

            const responseText = response?.text;

            if (
                typeof responseText !== "string" ||
                !responseText.trim()
            ) {
                throw createServiceError(
                    "Gemini returned an empty response.",
                    502
                );
            }

            console.log(`[AI] Request successful: ${model}`);

            return responseText.trim();

        } catch (error) {
            lastError = error;

            logGeminiError("[AI] Gemini request failed:", model, error);

            if (!isTemporaryError(error)) {
                throw error;
            }

            if (attempt === MAX_RETRIES) {
                break;
            }

            const delay = RETRY_DELAYS[attempt - 1] || 1000;

            console.log(`[AI] Retrying after ${delay}ms`);

            await wait(delay);
        }
    }

    throw lastError;
};


// ========================================
// MAIN AI RESPONSE FUNCTION
// ========================================

export const generateAIResponse = async (
    message,
    history = [],
    userRole = "employee"
) => {
    try {
        if (!API_KEY || !ai) {
            throw createServiceError(
                "Gemini API key is missing. Check GEMINI_API_KEY in backend .env.",
                500
            );
        }

        if (
            typeof message !== "string" ||
            !message.trim()
        ) {
            throw createServiceError(
                "Message is required.",
                400
            );
        }

        if (message.length > 10000) {
            throw createServiceError(
                "Message is too long.",
                400
            );
        }

        if (!Array.isArray(history)) {
            throw createServiceError(
                "Invalid chat history.",
                400
            );
        }

        const safeRole = ["admin", "employee"].includes(userRole)
            ? userRole
            : "employee";

        const contents = buildConversationContents(
            message,
            history
        );

        const config = {
            systemInstruction: `
You are WorkFlow AI Assistant.

You are an intelligent assistant inside an Employee and Project Management System.

Current user role: ${safeRole}.

Responsibilities:
1. Help users with project management.
2. Explain task planning and organization.
3. Improve productivity.
4. Support team collaboration.
5. Answer software development questions.
6. Help solve workplace problems.
7. Give beginner-friendly practical answers.

Security rules:
- Never claim to access database records unless supplied.
- Never invent employee, project or task information.
- Do not reveal private employee information.
- Respect the current user's role.
- Never claim to perform actions without an actual API or tool.

Response style:
- Use simple English.
- Use headings and bullet points when useful.
- Give step-by-step technical instructions.
- Keep responses relevant and concise.
            `,
            maxOutputTokens: 1200,
        };

        console.log("[AI] Using primary model:", PRIMARY_MODEL);

        try {
            return await generateWithRetry(
                PRIMARY_MODEL,
                contents,
                config
            );

        } catch (primaryError) {
            logGeminiError(
                "[AI] Primary model failed:",
                PRIMARY_MODEL,
                primaryError
            );

            if (
                !FALLBACK_MODEL ||
                FALLBACK_MODEL === PRIMARY_MODEL ||
                !shouldUseFallback(primaryError)
            ) {
                throw primaryError;
            }

            console.log("[AI] Trying fallback model:", FALLBACK_MODEL);

            return await generateWithRetry(
                FALLBACK_MODEL,
                contents,
                config
            );
        }

    } catch (error) {
        const status = getErrorStatus(error);

        console.error("[AI] Service error:", {
            status,
            message: error?.message,
        });

        if (error.statusCode && status === 400) {
            throw error;
        }

        if (status === 401 || status === 403) {
            throw createServiceError(
                "Gemini authentication failed. Check your API key and permissions.",
                502
            );
        }

        if (status === 429) {
            throw createServiceError(
                "Gemini API quota or rate limit reached. Please try again later.",
                429
            );
        }

        if (status === 404) {
            throw createServiceError(
                "Gemini model not found. Check your configured model name.",
                502
            );
        }

        if (status === 504) {
            throw createServiceError(
                "Gemini request timed out. Please try again.",
                504
            );
        }

        if (isTemporaryError(error)) {
            throw createServiceError(
                "Gemini is temporarily unavailable. Please try again.",
                503
            );
        }

        throw createServiceError(
            "Unable to generate an AI response. Please try again.",
            502
        );
    }
};
