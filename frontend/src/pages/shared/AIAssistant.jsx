
import { useState, useRef, useEffect } from "react";
import {
    Bot,
    Send,
    Trash2,
    Sparkles,
    User,
    LoaderCircle,
    MessageSquare,
    BarChart3,
    CheckCircle2,
    Clock3,
    AlertTriangle,
    ListTodo,
    Ban,
    RefreshCw,
} from "lucide-react";

import api from "../../services/api";
import { useAuth } from "../../context/Authcontext";
import "./AIAssistant.css";

const suggestions = [
    "How can I improve my productivity?",
    "Help me plan my project tasks.",
    "Explain Agile project management.",
    "How can I manage project deadlines?",
];

const AIAssistant = () => {
    const { user } = useAuth();

    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState("");
    const [loading, setLoading] = useState(false);

    // AI Insights states
    const [insights, setInsights] = useState(null);
    const [insightsLoading, setInsightsLoading] = useState(false);
    const [insightsError, setInsightsError] = useState("");

    const messagesEndRef = useRef(null);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({
            behavior: "smooth",
        });
    }, [messages, loading]);

    // Normal AI chat
    const sendMessage = async (text = input) => {
        const message = text.trim();

        if (!message || loading) return;

        const previousMessages = messages;

        const userMessage = {
            role: "user",
            content: message,
        };

        setMessages((prev) => [...prev, userMessage]);
        setInput("");
        setLoading(true);

        try {
            const response = await api.post(
                "/ai/chat",
                {
                    message,
                    history: previousMessages.slice(-10),
                },
                {
                    timeout: 60000,
                }
            );

            const reply =
                response.data?.reply ||
                "Sorry, I couldn't generate a response.";

            setMessages((prev) => [
                ...prev,
                {
                    role: "assistant",
                    content: reply,
                },
            ]);
        } catch (error) {
            console.error("AI Assistant Error:", error);

            setMessages((prev) => [
                ...prev,
                {
                    role: "assistant",
                    content:
                        error.response?.data?.message ||
                        "Unable to connect to Gemini. Please try again.",
                    isError: true,
                },
            ]);
        } finally {
            setLoading(false);
        }
    };

    // Generate AI task and project insights
    const generateInsights = async () => {
        if (insightsLoading) return;

        setInsightsLoading(true);
        setInsightsError("");

        try {
            const response = await api.get("/ai/insights", {
                timeout: 60000,
            });

            if (!response.data?.success) {
                throw new Error("Unable to generate AI insights.");
            }

            setInsights({
                statistics: response.data.statistics || {},
                reply: response.data.reply || "No analysis available.",
            });
        } catch (error) {
            console.error("AI Insights Error:", error);

            setInsightsError(
                error.response?.data?.message ||
                error.message ||
                "Unable to generate insights. Please try again."
            );
        } finally {
            setInsightsLoading(false);
        }
    };

    const clearConversation = () => {
        if (messages.length === 0) return;

        const confirmed = window.confirm(
            "Are you sure you want to clear this AI conversation?"
        );

        if (confirmed) {
            setMessages([]);
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        sendMessage();
    };

    const statistics = insights?.statistics || {};

    const insightCards = [
        {
            label: "Total Tasks",
            value: statistics.totalTasks ?? 0,
            icon: ListTodo,
            className: "total",
        },
        {
            label: "Completed",
            value: statistics.completedTasks ?? 0,
            icon: CheckCircle2,
            className: "completed",
        },
        {
            label: "Overdue",
            value: statistics.overdueTasks ?? 0,
            icon: AlertTriangle,
            className: "overdue",
        },
        {
            label: "Pending Acceptance",
            value: statistics.pendingAcceptance ?? 0,
            icon: Clock3,
            className: "pending",
        },
        {
            label: "Blocked",
            value: statistics.blockedTasks ?? 0,
            icon: Ban,
            className: "blocked",
        },
    ];

    return (
        <div className="wf-ai-page">
            <div className="wf-ai-header">
                <div>
                    <span className="wf-ai-eyebrow">
                        <Sparkles size={15} />
                        WORKFLOW INTELLIGENCE
                    </span>

                    <h1>AI Assistant</h1>

                    <p>
                        Your intelligent assistant for productivity,
                        project planning and problem solving.
                    </p>
                </div>

                <div className="wf-ai-header-actions">
                    <button
                        className="wf-ai-insights-button"
                        onClick={generateInsights}
                        disabled={insightsLoading}
                    >
                        {insightsLoading ? (
                            <LoaderCircle size={17} className="wf-ai-spin" />
                        ) : (
                            <BarChart3 size={17} />
                        )}

                        {insightsLoading
                            ? "Analyzing..."
                            : "Generate Insights"}
                    </button>

                    <button
                        className="wf-ai-clear-button"
                        onClick={clearConversation}
                        disabled={messages.length === 0 || loading}
                    >
                        <Trash2 size={16} />
                        Clear Chat
                    </button>
                </div>
            </div>

            {/* AI Insights Section */}
            <section className="wf-ai-insights-section">
                <div className="wf-ai-insights-heading">
                    <div className="wf-ai-insights-title">
                        <div className="wf-ai-insights-icon">
                            <Sparkles size={20} />
                        </div>

                        <div>
                            <h2>AI Project Insights</h2>
                            <p>
                                {user?.role === "admin"
                                    ? "AI analysis of all employee tasks and projects."
                                    : "AI analysis of your assigned tasks and progress."}
                            </p>
                        </div>
                    </div>

                    {insights && (
                        <button
                            className="wf-ai-refresh-button"
                            onClick={generateInsights}
                            disabled={insightsLoading}
                            title="Refresh insights"
                        >
                            <RefreshCw
                                size={17}
                                className={insightsLoading ? "wf-ai-spin" : ""}
                            />
                            Refresh
                        </button>
                    )}
                </div>

                {insightsLoading && (
                    <div className="wf-ai-insights-loading">
                        <LoaderCircle size={23} className="wf-ai-spin" />
                        <div>
                            <strong>Gemini is analyzing your tasks...</strong>
                            <p>
                                Collecting task statistics and preparing
                                recommendations.
                            </p>
                        </div>
                    </div>
                )}

                {insightsError && (
                    <div className="wf-ai-insights-error">
                        <AlertTriangle size={19} />
                        <span>{insightsError}</span>
                    </div>
                )}

                {insights && (
                    <>
                        <div className="wf-ai-insights-stats">
                            {insightCards.map((item) => {
                                const Icon = item.icon;

                                return (
                                    <div
                                        className={`wf-ai-insight-card ${item.className}`}
                                        key={item.label}
                                    >
                                        <div className="wf-ai-insight-card-icon">
                                            <Icon size={20} />
                                        </div>

                                        <div>
                                            <span>{item.label}</span>
                                            <strong>{item.value}</strong>
                                        </div>
                                    </div>
                                );
                            })}

                            <div className="wf-ai-insight-card progress">
                                <div className="wf-ai-insight-card-icon">
                                    <BarChart3 size={20} />
                                </div>

                                <div>
                                    <span>Average Progress</span>
                                    <strong>
                                        {Number(
                                            statistics.averageProgress || 0
                                        ).toFixed(1)}%
                                    </strong>
                                </div>
                            </div>
                        </div>

                        <div className="wf-ai-analysis-card">
                            <div className="wf-ai-analysis-heading">
                                <Sparkles size={19} />
                                <h3>Gemini Analysis & Recommendations</h3>
                            </div>

                            <div className="wf-ai-analysis-content">
                                {insights.reply}
                            </div>
                        </div>
                    </>
                )}

                {!insights && !insightsLoading && !insightsError && (
                    <div className="wf-ai-insights-empty">
                        <BarChart3 size={25} />
                        <div>
                            <strong>Your project insights are waiting.</strong>
                            <p>
                                Click Generate Insights to analyze task
                                progress, deadlines and productivity.
                            </p>
                        </div>
                    </div>
                )}
            </section>

            {/* Normal AI Chat */}
            <div className="wf-ai-chat-container">
                <div className="wf-ai-chat-top">
                    <div className="wf-ai-bot-avatar">
                        <Bot size={23} />
                    </div>

                    <div>
                        <h3>WorkFlow AI</h3>
                        <span>
                            <span className="wf-ai-online-dot" />
                            Gemini AI Assistant
                        </span>
                    </div>

                    <div className="wf-ai-powered">
                        <Sparkles size={14} />
                        Powered by Gemini
                    </div>
                </div>

                <div className="wf-ai-messages" data-lenis-prevent>
                    {messages.length === 0 && (
                        <div className="wf-ai-welcome">
                            <div className="wf-ai-welcome-icon">
                                <Bot size={38} />
                            </div>

                            <h2>Hello, {user?.name || "there"}!</h2>

                            <p>
                                I'm your WorkFlow AI Assistant.
                                How can I help you today?
                            </p>

                            <div className="wf-ai-suggestions">
                                {suggestions.map((item) => (
                                    <button
                                        key={item}
                                        onClick={() => sendMessage(item)}
                                        disabled={loading}
                                    >
                                        <MessageSquare size={16} />
                                        {item}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {messages.map((message, index) => (
                        <div
                            key={index}
                            className={`wf-ai-message-row ${message.role === "user"
                                    ? "user-message"
                                    : "assistant-message"
                                }`}
                        >
                            <div className="wf-ai-message-avatar">
                                {message.role === "user" ? (
                                    <User size={18} />
                                ) : (
                                    <Bot size={18} />
                                )}
                            </div>

                            <div
                                className={`wf-ai-message-bubble ${message.isError ? "error-message" : ""
                                    }`}
                            >
                                <span className="wf-ai-message-label">
                                    {message.role === "user"
                                        ? "You"
                                        : "WorkFlow AI"}
                                </span>

                                <p>{message.content}</p>
                            </div>
                        </div>
                    ))}

                    {loading && (
                        <div className="wf-ai-message-row assistant-message">
                            <div className="wf-ai-message-avatar">
                                <Bot size={18} />
                            </div>

                            <div className="wf-ai-typing">
                                <LoaderCircle size={17} />
                                Gemini is thinking...
                            </div>
                        </div>
                    )}

                    <div ref={messagesEndRef} />
                </div>

                <form
                    className="wf-ai-input-area"
                    onSubmit={handleSubmit}
                >
                    <input
                        type="text"
                        placeholder="Ask WorkFlow AI anything..."
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        maxLength={4000}
                        disabled={loading}
                    />

                    <button
                        type="submit"
                        disabled={!input.trim() || loading}
                    >
                        {loading ? (
                            <LoaderCircle size={19} />
                        ) : (
                            <Send size={19} />
                        )}
                        Send
                    </button>
                </form>

                <p className="wf-ai-disclaimer">
                    AI can make mistakes. Verify important information.
                </p>
            </div>
        </div>
    );
};

export default AIAssistant;
