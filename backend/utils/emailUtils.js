
export const notificationEmailTemplate = ({
    name,
    title,
    message,
    link,
}) => {
    const safeName = escapeHtml(name || "User");
    const safeTitle = escapeHtml(title || "WorkFlow Notification");
    const safeMessage = escapeHtml(message || "");
    const safeLink = link
        ? `${process.env.CLIENT_URL?.split(",")[0] || "http://localhost:5173"}${link}`
        : null;

    return `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:24px;color:#222;">
      <h2 style="color:#2563eb;">WorkFlow</h2>
      <p>Hello ${safeName},</p>
      <h3>${safeTitle}</h3>
      <p>${safeMessage}</p>
      ${safeLink
            ? `<p><a href="${escapeAttribute(safeLink)}"
              style="display:inline-block;padding:12px 20px;background:#2563eb;color:white;text-decoration:none;border-radius:6px;">
              Open WorkFlow
            </a></p>`
            : ""
        }
      <hr />
      <p style="font-size:12px;color:#777;">
        This is an automated notification from WorkFlow.
      </p>
    </div>
  `;
};

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => {
        const replacements = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
        };

        return replacements[character];
    });
}

function escapeAttribute(value) {
    return escapeHtml(value);
}
