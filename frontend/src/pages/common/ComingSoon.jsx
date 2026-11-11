import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Construction } from "lucide-react";

function ComingSoon() {
    const location = useLocation();
    const navigate = useNavigate();

    const pageName = location.pathname
        .split("/")
        .filter(Boolean)
        .pop()
        ?.split("-")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");

    return (
        <div className="wf-coming-soon">
            <div className="wf-coming-icon">
                <Construction size={32} />
            </div>

            <span className="wf-eyebrow">WORKFLOW WORKSPACE</span>

            <h2>{pageName || "Page"} is coming soon</h2>

            <p>
                This section will be developed in the upcoming steps.
                Your workspace layout is ready.
            </p>

            <button
                className="wf-primary-button"
                onClick={() => navigate(-1)}
            >
                <ArrowLeft size={17} />
                Go back
            </button>
        </div>
    );
}

export default ComingSoon;