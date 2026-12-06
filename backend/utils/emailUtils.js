
const escapeHtml = (value = "") => {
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
};

// ========================================
// VALIDATE AND BUILD NOTIFICATION LINK
// ========================================

const getSafeNotificationUrl = (link) => {
  try {
    if (
      typeof link !== "string" ||
      !link.startsWith("/") ||
      link.startsWith("//") ||
      link.includes("\\") ||
      /[\r\n]/.test(link)
    ) {
      return null;
    }

    const clientUrl = (
      process.env.CLIENT_URL?.split(",")[0] ||
      "http://localhost:5173"
    ).trim();

    const baseUrl = new URL(clientUrl);

    if (!["http:", "https:"].includes(baseUrl.protocol)) {
      return null;
    }

    if (baseUrl.username || baseUrl.password) {
      return null;
    }

    return new URL(link, baseUrl.origin).toString();
  } catch {
    return null;
  }
};

// ========================================
// NOTIFICATION EMAIL TEMPLATE
// ========================================

export const notificationEmailTemplate = ({
  name,
  title,
  message,
  link,
}) => {
  const safeName = escapeHtml(name || "User");
  const safeTitle = escapeHtml(
    title || "WorkFlow Notification"
  );
  const safeMessage = escapeHtml(message || "");

  const safeLink = getSafeNotificationUrl(link);

  return `
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>WorkFlow Notification</title>
    </head>

    <body style="
        margin: 0;
        padding: 24px 12px;
        background: #f1f5f9;
        font-family: Arial, sans-serif;
    ">
      <div style="
          font-family: Arial, sans-serif;
          max-width: 600px;
          margin: auto;
          padding: 30px;
          background: #ffffff;
          border-radius: 12px;
          color: #222;
      ">
        <h2 style="color:#2563eb;">WorkFlow</h2>

        <p>Hello ${safeName},</p>

        <h3 style="color:#1e293b;">
            ${safeTitle}
        </h3>

        <p style="
            color: #475569;
            line-height: 1.7;
            white-space: pre-line;
        ">
            ${safeMessage}
        </p>

        ${safeLink
      ? `
                <p style="margin: 28px 0;">
                    <a
                        href="${escapeHtml(safeLink)}"
                        style="
                            display: inline-block;
                            padding: 12px 20px;
                            background: #2563eb;
                            color: #ffffff;
                            text-decoration: none;
                            border-radius: 6px;
                            font-weight: bold;
                        "
                    >
                        Open WorkFlow
                    </a>
                </p>
                `
      : ""
    }

        <hr style="
            border: none;
            border-top: 1px solid #e2e8f0;
            margin: 24px 0;
        " />

        <p style="font-size:12px;color:#777;">
            This is an automated notification from WorkFlow.
        </p>
      </div>
    </body>
    </html>
    `;
};
