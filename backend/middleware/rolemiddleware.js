
const authorizeRoles = (...allowedRoles) => {
    return (req, res, next) => {
        try {
            // Check whether authentication middleware ran first
            if (!req.user) {
                return res.status(401).json({
                    success: false,
                    message: "Please authenticate first.",
                });
            }

            // Check whether user's role is allowed
            if (!allowedRoles.includes(req.user.role)) {
                return res.status(403).json({
                    success: false,
                    message: "Access denied. You do not have permission.",
                });
            }

            // User has the required role
            next();
        } catch (error) {
            console.error("Authorization error:", error.message);

            return res.status(500).json({
                success: false,
                message: "Authorization failed.",
            });
        }
    };
};

export default authorizeRoles;
