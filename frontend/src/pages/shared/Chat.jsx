
import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";

import { io } from "socket.io-client";

import {
    MessageCircle,
    Send,
    Search,
    RefreshCw,
    Circle,
    Paperclip,
    FileText,
    Download,
    Trash2,
    X,
} from "lucide-react";

import api from "../../services/api";
import { useAuth } from "../../context/Authcontext";
import Alert from "../../components/common/Alert";
import "./Chat.css";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const ALLOWED_FILE_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
    "text/plain",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
];

const getId = (value) => {
    if (!value) return "";

    return typeof value === "object"
        ? value._id || value.id || ""
        : value;
};

const getSocketUrl = () => {
    const apiUrl =
        import.meta.env.VITE_API_URL || "http://localhost:5000/api";

    return apiUrl.replace(/\/api\/?$/, "");
};

const getRole = (user) => user?.role?.toLowerCase() || "";

const getResponseData = (response) => {
    return response?.data?.data || response?.data || {};
};

const formatFileSize = (bytes = 0) => {
    if (bytes < 1024) return `${bytes} B`;

    if (bytes < 1024 * 1024) {
        return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const getAttachmentFilename = (url) => {
    if (!url) return "";

    try {
        return decodeURIComponent(url.split("/").pop());
    } catch {
        return url.split("/").pop();
    }
};

function Chat() {
    const { user } = useAuth();

    const [conversations, setConversations] = useState([]);
    const [employees, setEmployees] = useState([]);
    const [admins, setAdmins] = useState([]);
    const [messages, setMessages] = useState([]);
    const [activeConversation, setActiveConversation] = useState(null);

    const [selectedContact, setSelectedContact] = useState("");
    const [search, setSearch] = useState("");
    const [messageText, setMessageText] = useState("");

    const [loading, setLoading] = useState(true);
    const [messagesLoading, setMessagesLoading] = useState(false);
    const [sending, setSending] = useState(false);
    const [startingChat, setStartingChat] = useState(false);
    const [deletingMessageId, setDeletingMessageId] = useState("");
    const [clearingChat, setClearingChat] = useState(false);

    const [uploading, setUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [attachmentUrls, setAttachmentUrls] = useState({});
    const [error, setError] = useState("");

    // Custom center-screen alert state
    const [alertConfig, setAlertConfig] = useState(null);

    const socketRef = useRef(null);
    const bottomRef = useRef(null);
    const fileInputRef = useRef(null);
    const activeConversationIdRef = useRef("");

    const isAdmin = getRole(user) === "admin";
    const isEmployee = getRole(user) === "employee";

    useEffect(() => {
        activeConversationIdRef.current = getId(activeConversation);
    }, [activeConversation]);

    const getOtherParticipant = useCallback(
        (conversation) => {
            const participants = conversation?.participants || [];

            return (
                participants.find(
                    (participant) => getId(participant) !== getId(user)
                ) || null
            );
        },
        [user]
    );

    const filterAllowedConversations = useCallback(
        (list) => {
            return list.filter((conversation) => {
                const otherUser = getOtherParticipant(conversation);
                const otherRole = getRole(otherUser);

                if (isAdmin) return otherRole === "employee";
                if (isEmployee) return otherRole === "admin";

                return false;
            });
        },
        [getOtherParticipant, isAdmin, isEmployee]
    );

    // Load conversations.
    const fetchConversations = useCallback(async () => {
        try {
            const response = await api.get("/chat/conversations");
            const data = getResponseData(response);

            const list = Array.isArray(data.conversations)
                ? data.conversations
                : [];

            const allowedList = filterAllowedConversations(list);

            setConversations(allowedList);

            return allowedList;
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load conversations."
            );

            return [];
        }
    }, [filterAllowedConversations]);

    // Admin loads active employees.
    const fetchEmployees = useCallback(async () => {
        if (!isAdmin) return;

        try {
            const response = await api.get("/employees");
            const data = getResponseData(response);

            const list = data.employees || data;

            setEmployees(
                (Array.isArray(list) ? list : []).filter(
                    (employee) =>
                        employee.isActive !== false &&
                        getRole(employee) === "employee"
                )
            );
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load employees."
            );
        }
    }, [isAdmin]);

    // Employee loads active Admin contacts.
    const fetchAdmins = useCallback(async () => {
        if (!isEmployee) return;

        try {
            const response = await api.get("/chat/admins");
            const data = getResponseData(response);

            const list = data.admins || [];

            setAdmins(Array.isArray(list) ? list : []);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load Admin contacts."
            );
        }
    }, [isEmployee]);

    // Load messages.
    const fetchMessages = useCallback(async (conversationId) => {
        if (!conversationId) return;

        try {
            setMessagesLoading(true);

            const response = await api.get(
                `/chat/conversations/${conversationId}/messages?limit=100`
            );

            const data = getResponseData(response);

            setMessages(
                Array.isArray(data.messages) ? data.messages : []
            );
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load messages."
            );

            setMessages([]);
        } finally {
            setMessagesLoading(false);
        }
    }, []);

    // Initial loading.
    useEffect(() => {
        let mounted = true;

        const loadPage = async () => {
            setLoading(true);

            const [conversationList] = await Promise.all([
                fetchConversations(),
                fetchEmployees(),
                fetchAdmins(),
            ]);

            if (!mounted) return;

            if (conversationList.length > 0) {
                setActiveConversation(conversationList[0]);
            }

            setLoading(false);
        };

        loadPage();

        return () => {
            mounted = false;
        };
    }, [fetchConversations, fetchEmployees, fetchAdmins]);

    // Socket connection.
    useEffect(() => {
        const token = localStorage.getItem("workflow_token");

        if (!token) {
            console.warn("Chat socket: No authentication token found.");
            return;
        }

        const socket = io(getSocketUrl(), {
            auth: { token },
            transports: ["polling", "websocket"],
            upgrade: true,
            reconnection: true,
            reconnectionAttempts: 5,
            reconnectionDelay: 1000,
            timeout: 20000,
        });

        socketRef.current = socket;

        socket.on("connect", () => {
            console.log("Chat socket connected:", socket.id);
        });

        socket.on("connect_error", (err) => {
            console.error("Chat socket connection error:", err.message);
        });

        socket.on("disconnect", (reason) => {
            console.log("Chat socket disconnected:", reason);
        });

        // Receive new messages.
        socket.on("new_message", (newMessage) => {
            const conversationId = getId(newMessage?.conversation);

            if (conversationId === activeConversationIdRef.current) {
                setMessages((previous) => {
                    const exists = previous.some(
                        (item) => getId(item) === getId(newMessage)
                    );

                    return exists ? previous : [...previous, newMessage];
                });
            }

            fetchConversations();
        });

        // Handle deleted messages.
        socket.on("message_deleted", (payload) => {
            const conversationId = getId(payload?.conversationId);
            const deletedMessage = payload?.message;

            if (
                conversationId === activeConversationIdRef.current &&
                deletedMessage
            ) {
                setMessages((previous) =>
                    previous.map((message) =>
                        getId(message) === getId(deletedMessage)
                            ? deletedMessage
                            : message
                    )
                );
            }

            fetchConversations();
        });

        // Handle cleared conversations.
        socket.on("chat_cleared", (payload) => {
            const conversationId = getId(payload?.conversationId);

            if (conversationId === activeConversationIdRef.current) {
                setMessages([]);
                setAttachmentUrls({});
            }

            fetchConversations();
        });

        return () => {
            socket.disconnect();
            socketRef.current = null;
        };
    }, [fetchConversations]);

    // Join selected conversation.
    useEffect(() => {
        const conversationId = getId(activeConversation);

        if (!conversationId) {
            setMessages([]);
            return;
        }

        fetchMessages(conversationId);

        const socket = socketRef.current;

        if (socket) {
            socket.emit("join_conversation", conversationId, (result) => {
                if (result?.success === false) {
                    console.error(
                        "Unable to join conversation:",
                        result.message
                    );
                }
            });
        }

        return () => {
            if (socket) {
                socket.emit("leave_conversation", conversationId);
            }
        };
    }, [activeConversation, fetchMessages]);

    // Load image attachments through authenticated API.
    useEffect(() => {
        let cancelled = false;
        const createdUrls = [];

        const imageAttachments = messages.flatMap((message) =>
            (message.attachments || [])
                .filter((attachment) =>
                    attachment.mimeType?.startsWith("image/")
                )
                .map((attachment) => ({
                    filename: getAttachmentFilename(attachment.url),
                    url: attachment.url,
                }))
        );

        const uniqueImages = [
            ...new Map(
                imageAttachments.map((item) => [item.filename, item])
            ).values(),
        ];

        const loadImages = async () => {
            const loadedUrls = {};

            await Promise.all(
                uniqueImages.map(async (attachment) => {
                    if (!attachment.filename) return;

                    try {
                        const response = await api.get(
                            `/chat/attachments/${encodeURIComponent(
                                attachment.filename
                            )}`,
                            { responseType: "blob" }
                        );

                        if (cancelled) return;

                        const objectUrl = URL.createObjectURL(response.data);

                        createdUrls.push(objectUrl);
                        loadedUrls[attachment.filename] = objectUrl;
                    } catch (err) {
                        console.error(
                            "Unable to load chat image:",
                            attachment.filename,
                            err.response?.status || err.message
                        );
                    }
                })
            );

            if (!cancelled) {
                setAttachmentUrls(loadedUrls);
            }
        };

        loadImages();

        return () => {
            cancelled = true;

            createdUrls.forEach((url) => {
                URL.revokeObjectURL(url);
            });
        };
    }, [messages]);

    // Scroll to latest message.
    useEffect(() => {
        bottomRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "end",
        });
    }, [messages]);

    // Search conversations.
    const filteredConversations = useMemo(() => {
        return conversations.filter((conversation) => {
            const otherUser = getOtherParticipant(conversation);

            const name = (
                otherUser?.name ||
                otherUser?.email ||
                "Conversation"
            ).toLowerCase();

            return name.includes(search.toLowerCase());
        });
    }, [conversations, getOtherParticipant, search]);

    // Start private Admin-Employee conversation.
    const startConversation = async () => {
        if (!isAdmin && !isEmployee) return;

        if (!selectedContact) {
            setError(
                isAdmin
                    ? "Please select an employee."
                    : "Please select an Admin."
            );
            return;
        }

        try {
            setStartingChat(true);
            setError("");

            const response = await api.post("/chat/conversations", {
                otherUserId: selectedContact,
            });

            const data = getResponseData(response);
            const conversation = data.conversation;

            if (!conversation?._id) {
                console.error(
                    "Invalid conversation response:",
                    response.data
                );

                setError("Backend did not return a valid conversation.");
                return;
            }

            const list = await fetchConversations();

            const selected = list.find(
                (item) => getId(item) === getId(conversation)
            );

            setActiveConversation(selected || conversation);

            setSelectedContact("");
            setSearch("");
        } catch (err) {
            console.error(
                "Start conversation error:",
                err.response?.data || err
            );

            setError(
                err.response?.data?.message ||
                "Unable to start this conversation."
            );
        } finally {
            setStartingChat(false);
        }
    };

    // Send text message.
    const handleSendMessage = async (event) => {
        event.preventDefault();

        const content = messageText.trim();
        const conversationId = getId(activeConversation);

        if (!content || !conversationId || sending || uploading) return;

        try {
            setSending(true);
            setError("");

            await api.post(
                `/chat/conversations/${conversationId}/messages`,
                { content }
            );

            setMessageText("");

            await fetchMessages(conversationId);
            await fetchConversations();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to send message."
            );
        } finally {
            setSending(false);
        }
    };

    // Show confirmation before deleting a message.
    const handleDeleteMessage = (message) => {
        const messageId = getId(message);

        if (!messageId || deletingMessageId) return;

        if (!isMyMessage(message)) {
            setAlertConfig({
                type: "error",
                title: "Delete Not Allowed",
                message: "You can only delete your own messages.",
            });
            return;
        }

        setAlertConfig({
            type: "warning",
            title: "Delete Message?",
            message:
                "Are you sure you want to delete this message for everyone? Any attached image or file will also be deleted.",
            confirmText: "Delete Message",
            action: "delete-message",
            messageData: message,
        });
    };

    // Show confirmation before clearing the chat.
    const handleClearChat = () => {
        if (!getId(activeConversation) || clearingChat) return;

        if (messages.length === 0) return;

        setAlertConfig({
            type: "warning",
            title: "Clear Entire Chat?",
            message:
                "This will delete all messages, images, and files for both participants. This action cannot be undone.",
            confirmText: "Clear Chat",
            action: "clear-chat",
        });
    };

    // Perform message deletion after confirmation.
    const performDeleteMessage = async (message) => {
        const conversationId = getId(activeConversation);
        const messageId = getId(message);

        if (!conversationId || !messageId || deletingMessageId) return;

        try {
            setDeletingMessageId(messageId);
            setError("");

            const response = await api.delete(
                `/chat/conversations/${conversationId}/messages/${messageId}`
            );

            const data = getResponseData(response);
            const deletedMessage = data.data || data;

            if (deletedMessage?._id) {
                setMessages((previous) =>
                    previous.map((item) =>
                        getId(item) === messageId ? deletedMessage : item
                    )
                );
            } else {
                setMessages((previous) =>
                    previous.map((item) =>
                        getId(item) === messageId
                            ? {
                                ...item,
                                isDeleted: true,
                                content: "",
                                attachments: [],
                            }
                            : item
                    )
                );
            }

            await fetchConversations();

            setAlertConfig({
                type: "success",
                title: "Message Deleted",
                message: "Your message has been deleted for everyone.",
            });
        } catch (err) {
            setAlertConfig({
                type: "error",
                title: "Delete Failed",
                message:
                    err.response?.data?.message ||
                    "Unable to delete this message. Please try again.",
            });
        } finally {
            setDeletingMessageId("");
        }
    };

    // Perform chat clearing after confirmation.
    const performClearChat = async () => {
        const conversationId = getId(activeConversation);

        if (!conversationId || clearingChat) return;

        try {
            setClearingChat(true);
            setError("");

            await api.delete(
                `/chat/conversations/${conversationId}/clear`
            );

            setMessages([]);
            setAttachmentUrls({});

            await fetchConversations();

            setAlertConfig({
                type: "success",
                title: "Chat Cleared",
                message:
                    "The conversation has been cleared for both participants.",
            });
        } catch (err) {
            setAlertConfig({
                type: "error",
                title: "Unable to Clear Chat",
                message:
                    err.response?.data?.message ||
                    "Unable to clear this conversation. Please try again.",
            });
        } finally {
            setClearingChat(false);
        }
    };

    // Handle Alert confirmation.
    const handleAlertConfirm = async () => {
        const action = alertConfig?.action;
        const message = alertConfig?.messageData;

        setAlertConfig(null);

        if (action === "delete-message") {
            await performDeleteMessage(message);
        } else if (action === "clear-chat") {
            await performClearChat();
        }
    };

    // Open file picker.
    const openFilePicker = () => {
        if (!getId(activeConversation) || uploading) return;

        fileInputRef.current?.click();
    };

    // Upload image or document.
    const handleFileSelected = async (event) => {
        const file = event.target.files?.[0];

        event.target.value = "";

        if (!file) return;

        const conversationId = getId(activeConversation);

        if (!conversationId) {
            setError("Please open a conversation first.");
            return;
        }

        if (!ALLOWED_FILE_TYPES.includes(file.type)) {
            setError(
                "Unsupported file type. Please select an image or supported document."
            );
            return;
        }

        if (file.size > MAX_FILE_SIZE) {
            setError("File size cannot exceed 10 MB.");
            return;
        }

        try {
            setUploading(true);
            setUploadProgress(0);
            setError("");

            const formData = new FormData();
            formData.append("file", file);

            await api.post(
                `/chat/${conversationId}/attachments`,
                formData,
                {
                    headers: {
                        "Content-Type": "multipart/form-data",
                    },
                    onUploadProgress: (progressEvent) => {
                        if (!progressEvent.total) return;

                        const percentage = Math.round(
                            (progressEvent.loaded * 100) /
                            progressEvent.total
                        );

                        setUploadProgress(percentage);
                    },
                }
            );

            await fetchMessages(conversationId);
            await fetchConversations();

            setUploadProgress(100);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to upload attachment."
            );
        } finally {
            setUploading(false);

            setTimeout(() => {
                setUploadProgress(0);
            }, 800);
        }
    };

    // Download attachment through authenticated API.
    const handleDownloadAttachment = async (attachment) => {
        const filename = getAttachmentFilename(attachment?.url);

        if (!filename) {
            setError("Invalid attachment URL.");
            return;
        }

        try {
            setError("");

            const response = await api.get(
                `/chat/attachments/${encodeURIComponent(filename)}`,
                { responseType: "blob" }
            );

            const objectUrl = URL.createObjectURL(response.data);
            const link = document.createElement("a");

            link.href = objectUrl;
            link.download = attachment.originalName || filename;

            document.body.appendChild(link);
            link.click();
            link.remove();

            URL.revokeObjectURL(objectUrl);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to download attachment."
            );
        }
    };

    const isMyMessage = (message) =>
        getId(message.sender) === getId(user);

    const formatTime = (date) => {
        if (!date) return "";

        return new Date(date).toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
        });
    };

    const renderAttachments = (message) => {
        const attachments = message.attachments || [];

        if (attachments.length === 0) return null;

        return (
            <div className="wf-chat-attachments">
                {attachments.map((attachment, index) => {
                    const filename = getAttachmentFilename(attachment.url);
                    const isImage =
                        attachment.mimeType?.startsWith("image/");
                    const imageUrl = attachmentUrls[filename];

                    if (isImage) {
                        return (
                            <div
                                className="wf-chat-image-attachment"
                                key={`${filename}-${index}`}
                            >
                                {imageUrl ? (
                                    <a
                                        href={imageUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        title="Open image"
                                    >
                                        <img
                                            src={imageUrl}
                                            alt={attachment.originalName || "Chat image"}
                                        />
                                    </a>
                                ) : (
                                    <div className="wf-chat-image-loading">
                                        <RefreshCw
                                            size={18}
                                            className="wf-chat-spin"
                                        />
                                        <span>Loading image...</span>
                                    </div>
                                )}

                                <button
                                    type="button"
                                    onClick={() =>
                                        handleDownloadAttachment(attachment)
                                    }
                                    title="Download image"
                                    aria-label="Download image"
                                >
                                    <Download size={15} />
                                </button>
                            </div>
                        );
                    }

                    return (
                        <div
                            className="wf-chat-file-attachment"
                            key={`${filename}-${index}`}
                        >
                            <div className="wf-chat-file-icon">
                                <FileText size={22} />
                            </div>

                            <div className="wf-chat-file-info">
                                <strong>
                                    {attachment.originalName || filename}
                                </strong>

                                <span>
                                    {formatFileSize(attachment.size)}
                                </span>
                            </div>

                            <button
                                type="button"
                                onClick={() =>
                                    handleDownloadAttachment(attachment)
                                }
                                title="Download file"
                                aria-label="Download file"
                            >
                                <Download size={17} />
                            </button>
                        </div>
                    );
                })}
            </div>
        );
    };

    if (loading) {
        return (
            <div className="wf-chat-loading">
                <RefreshCw size={22} className="wf-chat-spin" />
                <p>Loading conversations...</p>
            </div>
        );
    }

    const activeOtherUser = getOtherParticipant(activeConversation);
    const contacts = isAdmin ? employees : admins;

    return (
        <div className="wf-chat-page">
            {/* Reusable center-screen Alert */}
            <Alert
                show={Boolean(alertConfig)}
                type={alertConfig?.type || "info"}
                title={alertConfig?.title}
                message={alertConfig?.message}
                confirmText={alertConfig?.confirmText || "OK"}
                cancelText="Cancel"
                onConfirm={
                    alertConfig?.action
                        ? handleAlertConfirm
                        : () => setAlertConfig(null)
                }
                onCancel={
                    alertConfig?.action
                        ? () => setAlertConfig(null)
                        : undefined
                }
                onClose={() => setAlertConfig(null)}
            />

            <div className="wf-chat-heading">
                <div>
                    <span>COMMUNICATION</span>
                    <h1>Messages</h1>
                    <p>
                        {isAdmin
                            ? "Chat privately with your employees."
                            : "Start a private conversation with Admin."}
                    </p>
                </div>
            </div>

            {error && (
                <div className="wf-chat-error">
                    {error}

                    <button
                        type="button"
                        onClick={() => setError("")}
                        aria-label="Close error"
                    >
                        <X size={16} />
                    </button>
                </div>
            )}

            <div className="wf-chat-container">
                <aside className="wf-chat-sidebar">
                    <div className="wf-chat-sidebar-heading">
                        <h2>{isAdmin ? "Employee Chats" : "Admin Chat"}</h2>
                        <span>{conversations.length}</span>
                    </div>

                    <div className="wf-chat-search">
                        <Search size={17} />

                        <input
                            value={search}
                            onChange={(event) =>
                                setSearch(event.target.value)
                            }
                            placeholder={
                                isAdmin
                                    ? "Search employees..."
                                    : "Search conversation..."
                            }
                        />
                    </div>

                    <div className="wf-chat-new">
                        <label htmlFor="chat-contact">
                            {isAdmin
                                ? "Start a private chat"
                                : "Start a chat with Admin"}
                        </label>

                        <select
                            id="chat-contact"
                            value={selectedContact}
                            onChange={(event) =>
                                setSelectedContact(event.target.value)
                            }
                        >
                            <option value="">
                                {isAdmin ? "Select employee" : "Select Admin"}
                            </option>

                            {contacts.map((contact) => (
                                <option key={contact._id} value={contact._id}>
                                    {contact.name}
                                    {contact.email
                                        ? ` (${contact.email})`
                                        : ""}
                                </option>
                            ))}
                        </select>

                        <button
                            type="button"
                            onClick={startConversation}
                            disabled={!selectedContact || startingChat}
                        >
                            {startingChat ? (
                                <RefreshCw
                                    size={15}
                                    className="wf-chat-spin"
                                />
                            ) : (
                                <MessageCircle size={15} />
                            )}

                            {startingChat
                                ? "Opening Chat..."
                                : "Start Private Chat"}
                        </button>

                        {contacts.length === 0 && (
                            <p className="wf-chat-contact-empty">
                                {isAdmin
                                    ? "No active employees available."
                                    : "No active Admin accounts available."}
                            </p>
                        )}
                    </div>

                    <div
                        className="wf-chat-conversation-list"
                        data-lenis-prevent
                    >
                        {filteredConversations.length === 0 ? (
                            <div className="wf-chat-no-conversations">
                                {isAdmin
                                    ? "No employee conversations yet. Select an employee to start a private chat."
                                    : "No conversations yet. Select an Admin above to start a private chat."}
                            </div>
                        ) : (
                            filteredConversations.map((conversation) => {
                                const otherUser =
                                    getOtherParticipant(conversation);

                                const active =
                                    getId(activeConversation) ===
                                    getId(conversation);

                                return (
                                    <button
                                        type="button"
                                        key={getId(conversation)}
                                        className={`wf-chat-conversation ${active ? "active" : ""}`}
                                        onClick={() =>
                                            setActiveConversation(conversation)
                                        }
                                    >
                                        <div className="wf-chat-avatar">
                                            {(otherUser?.name || "U")
                                                .charAt(0)
                                                .toUpperCase()}
                                        </div>

                                        <div className="wf-chat-conversation-info">
                                            <strong>
                                                {otherUser?.name ||
                                                    otherUser?.email ||
                                                    "WorkFlow User"}
                                            </strong>

                                            <span>
                                                {conversation.lastMessage
                                                    ?.content ||
                                                    (conversation.lastMessage
                                                        ? "Attachment"
                                                        : "Start a private conversation")}
                                            </span>
                                        </div>
                                    </button>
                                );
                            })
                        )}
                    </div>
                </aside>

                <section className="wf-chat-main">
                    {activeConversation && activeOtherUser ? (
                        <>
                            <div className="wf-chat-main-header">
                                <div className="wf-chat-avatar">
                                    {(activeOtherUser.name || "U")
                                        .charAt(0)
                                        .toUpperCase()}
                                </div>

                                <div>
                                    <h3>
                                        {activeOtherUser.name ||
                                            activeOtherUser.email ||
                                            "WorkFlow User"}
                                    </h3>

                                    <span>
                                        <Circle size={8} />
                                        Private conversation
                                    </span>
                                </div>

                                <button
                                    type="button"
                                    className="wf-chat-clear-button"
                                    onClick={handleClearChat}
                                    disabled={clearingChat || messages.length === 0}
                                    title="Clear chat for both participants"
                                >
                                    {clearingChat ? (
                                        <RefreshCw size={16} className="wf-chat-spin" />
                                    ) : (
                                        <Trash2 size={16} />
                                    )}

                                    <span>
                                        {clearingChat ? "Clearing..." : "Clear Chat"}
                                    </span>
                                </button>
                            </div>

                            <div
                                className="wf-chat-messages"
                                data-lenis-prevent
                            >
                                {messagesLoading ? (
                                    <p className="wf-chat-message-empty">
                                        Loading messages...
                                    </p>
                                ) : messages.length === 0 ? (
                                    <div className="wf-chat-message-empty">
                                        <MessageCircle size={34} />
                                        <p>No messages yet. Say hello!</p>
                                    </div>
                                ) : (
                                    messages.map((message) => (
                                        <div
                                            key={getId(message)}
                                            className={`wf-chat-message-row ${isMyMessage(message) ? "mine" : "theirs"}`}
                                        >
                                            <div className="wf-chat-message-content">
                                                <div
                                                    className={`wf-chat-message-bubble ${message.isDeleted ? "deleted" : ""}`}
                                                >
                                                    {message.isDeleted ? (
                                                        <p className="wf-chat-deleted-text">
                                                            This message was deleted.
                                                        </p>
                                                    ) : (
                                                        <>
                                                            {message.content?.trim() && (
                                                                <p>{message.content}</p>
                                                            )}

                                                            {renderAttachments(message)}
                                                        </>
                                                    )}

                                                    <span>
                                                        {formatTime(message.createdAt)}
                                                    </span>
                                                </div>

                                                {isMyMessage(message) && !message.isDeleted && (
                                                    <button
                                                        type="button"
                                                        className="wf-chat-delete-message"
                                                        onClick={() => handleDeleteMessage(message)}
                                                        disabled={deletingMessageId === getId(message)}
                                                        title="Delete message for everyone"
                                                        aria-label="Delete message for everyone"
                                                    >
                                                        {deletingMessageId === getId(message) ? (
                                                            <RefreshCw size={14} className="wf-chat-spin" />
                                                        ) : (
                                                            <Trash2 size={14} />
                                                        )}
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    ))
                                )}

                                <div ref={bottomRef} />
                            </div>

                            {uploading && (
                                <div className="wf-chat-upload-progress">
                                    <div>
                                        <span>Uploading attachment...</span>
                                        <strong>{uploadProgress}%</strong>
                                    </div>

                                    <div className="wf-chat-upload-track">
                                        <div
                                            style={{
                                                width: `${uploadProgress}%`,
                                            }}
                                        />
                                    </div>
                                </div>
                            )}

                            <form
                                className="wf-chat-composer"
                                onSubmit={handleSendMessage}
                            >
                                <input
                                    type="file"
                                    ref={fileInputRef}
                                    hidden
                                    accept=".jpg,.jpeg,.png,.webp,.pdf,.txt,.doc,.docx,.xls,.xlsx"
                                    onChange={handleFileSelected}
                                />

                                <button
                                    type="button"
                                    className="wf-chat-attach-button"
                                    onClick={openFilePicker}
                                    disabled={uploading}
                                    title="Attach image or document"
                                    aria-label="Attach image or document"
                                >
                                    <Paperclip size={19} />
                                </button>

                                <input
                                    value={messageText}
                                    onChange={(event) =>
                                        setMessageText(event.target.value)
                                    }
                                    placeholder="Type your message..."
                                    maxLength={5000}
                                    disabled={uploading}
                                />

                                <button
                                    type="submit"
                                    disabled={
                                        !messageText.trim() ||
                                        sending ||
                                        uploading
                                    }
                                    aria-label="Send message"
                                >
                                    {sending ? (
                                        <RefreshCw
                                            size={18}
                                            className="wf-chat-spin"
                                        />
                                    ) : (
                                        <Send size={18} />
                                    )}
                                </button>
                            </form>

                            <p className="wf-chat-attachment-hint">
                                Images and documents · Maximum file size 10 MB
                            </p>
                        </>
                    ) : (
                        <div className="wf-chat-welcome">
                            <div>
                                <MessageCircle size={42} />
                            </div>

                            <h2>
                                {isAdmin
                                    ? "Your employee chats"
                                    : "Your private Admin chat"}
                            </h2>

                            <p>
                                {isAdmin
                                    ? "Select an employee to open their private conversation, or start a new one."
                                    : "Select an Admin from the left panel to start your private conversation."}
                            </p>
                        </div>
                    )}
                </section>
            </div>
        </div>
    );
}

export default Chat;
