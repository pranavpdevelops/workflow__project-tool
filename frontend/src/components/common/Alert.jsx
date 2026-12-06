import {
    CheckCircle2,
    XCircle,
    AlertTriangle,
    Info,
    X,
} from "lucide-react";

import "./Alert.css";

const alertConfig = {
    success: {
        icon: CheckCircle2,
        title: "Success",
    },
    error: {
        icon: XCircle,
        title: "Something went wrong",
    },
    warning: {
        icon: AlertTriangle,
        title: "Warning",
    },
    info: {
        icon: Info,
        title: "Information",
    },
};

function Alert({
    show = false,
    type = "info",
    title,
    message,
    onClose,
    onConfirm,
    confirmText = "Confirm",
    cancelText = "Cancel",
    onCancel,
}) {
    if (!show) return null;

    const config = alertConfig[type] || alertConfig.info;
    const Icon = config.icon;

    const handleBackdropClick = (event) => {
        if (event.target === event.currentTarget) {
            onClose?.();
        }
    };

    return (
        <div
            className="wf-alert-overlay"
            onMouseDown={handleBackdropClick}
        >
            <div
                className={`wf-alert-modal wf-alert-${type}`}
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="wf-alert-title"
            >
                <button
                    type="button"
                    className="wf-alert-close"
                    onClick={onClose}
                    aria-label="Close alert"
                >
                    <X size={19} />
                </button>

                <div className="wf-alert-icon">
                    <Icon size={32} />
                </div>

                <h3 id="wf-alert-title">
                    {title || config.title}
                </h3>

                <p>{message}</p>

                <div className="wf-alert-actions">
                    {onCancel && (
                        <button
                            type="button"
                            className="wf-alert-cancel"
                            onClick={onCancel}
                        >
                            {cancelText}
                        </button>
                    )}

                    {onConfirm ? (
                        <button
                            type="button"
                            className="wf-alert-confirm"
                            onClick={onConfirm}
                        >
                            {confirmText}
                        </button>
                    ) : (
                        <button
                            type="button"
                            className="wf-alert-confirm"
                            onClick={onClose}
                        >
                            OK
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}

export default Alert;