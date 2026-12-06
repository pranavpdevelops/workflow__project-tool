
import multer from "multer";
import path from "path";
import fs from "fs";
import fsPromises from "fs/promises";
import crypto from "crypto";

// ========================================
// UPLOAD DIRECTORY
// ========================================

const uploadDirectory = path.resolve(
    process.cwd(),
    "uploads",
    "chat"
);

if (!fs.existsSync(uploadDirectory)) {
    fs.mkdirSync(uploadDirectory, { recursive: true });
}

// Reject a symbolic link or a non-directory upload location.
const directoryStats = fs.lstatSync(uploadDirectory);

if (
    !directoryStats.isDirectory() ||
    directoryStats.isSymbolicLink()
) {
    throw new Error(
        "uploads/chat must be a real directory"
    );
}

// ========================================
// ALLOWED FILE TYPES
// ========================================

const allowedFileTypes = {
    ".jpg": { mime: "image/jpeg", type: "jpeg" },
    ".jpeg": { mime: "image/jpeg", type: "jpeg" },
    ".png": { mime: "image/png", type: "png" },
    ".webp": { mime: "image/webp", type: "webp" },
    ".pdf": { mime: "application/pdf", type: "pdf" },
    ".txt": { mime: "text/plain", type: "text" },
    ".doc": { mime: "application/msword", type: "doc" },
    ".docx": {
        mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        type: "docx",
    },
    ".xls": { mime: "application/vnd.ms-excel", type: "xls" },
    ".xlsx": {
        mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        type: "xlsx",
    },
};

// ========================================
// FILE SIGNATURE VALIDATION
// ========================================

const hasValidSignature = (buffer, type) => {
    switch (type) {
        case "jpeg":
            return (
                buffer.length >= 3 &&
                buffer[0] === 0xff &&
                buffer[1] === 0xd8 &&
                buffer[2] === 0xff
            );

        case "png":
            return (
                buffer.length >= 8 &&
                buffer.subarray(0, 8).equals(
                    Buffer.from([
                        0x89, 0x50, 0x4e, 0x47,
                        0x0d, 0x0a, 0x1a, 0x0a,
                    ])
                )
            );

        case "webp":
            return (
                buffer.length >= 12 &&
                buffer.toString("ascii", 0, 4) === "RIFF" &&
                buffer.toString("ascii", 8, 12) === "WEBP"
            );

        case "pdf":
            return (
                buffer.length >= 5 &&
                buffer.subarray(0, 5).equals(
                    Buffer.from("%PDF-")
                )
            );

        case "doc":
        case "xls":
            return (
                buffer.length >= 8 &&
                buffer.subarray(0, 8).equals(
                    Buffer.from([
                        0xd0, 0xcf, 0x11, 0xe0,
                        0xa1, 0xb1, 0x1a, 0xe1,
                    ])
                )
            );

        case "docx":
        case "xlsx":
            return (
                buffer.length >= 4 &&
                buffer[0] === 0x50 &&
                buffer[1] === 0x4b &&
                buffer[2] === 0x03 &&
                buffer[3] === 0x04
            );

        case "text":
            // Validate the complete file as UTF-8.
            if (buffer.includes(0)) {
                return false;
            }

            try {
                const decoder = new TextDecoder(
                    "utf-8",
                    { fatal: true }
                );

                decoder.decode(buffer);

                return true;
            } catch {
                return false;
            }

        default:
            return false;
    }
};

// ========================================
// MULTER STORAGE
// ========================================

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDirectory);
    },

    filename: (req, file, cb) => {
        const extension = path.extname(
            file.originalname
        ).toLowerCase();

        // Never use the original filename on disk.
        cb(
            null,
            `${crypto.randomUUID()}${extension}`
        );
    },
});

// ========================================
// MIME TYPE AND EXTENSION FILTER
// ========================================

const fileFilter = (req, file, cb) => {
    const extension = path.extname(
        file.originalname
    ).toLowerCase();

    const allowedType = allowedFileTypes[extension];

    if (
        !allowedType ||
        allowedType.mime !== file.mimetype
    ) {
        const error = new Error(
            "Unsupported file type or mismatched file extension."
        );

        error.statusCode = 400;

        return cb(error);
    }

    cb(null, true);
};

// ========================================
// MULTER CONFIGURATION
// ========================================

const upload = multer({
    storage,
    fileFilter,

    limits: {
        fileSize: 10 * 1024 * 1024, // 10 MB
        files: 1,
        fields: 5,
        fieldSize: 16 * 1024,
        parts: 6,
        fieldNameSize: 100,
    },
});

// ========================================
// VERIFY ACTUAL FILE CONTENT
// ========================================

export const validateChatFileSignature = async (
    req,
    res,
    next
) => {
    if (!req.file) {
        return next();
    }

    try {
        const extension = path.extname(
            req.file.originalname
        ).toLowerCase();

        const allowedType = allowedFileTypes[extension];

        if (!allowedType) {
            const error = new Error(
                "Unsupported file extension"
            );

            error.statusCode = 400;

            throw error;
        }

        // Read the complete file.
        // Multer already limits uploads to 10 MB.
        const buffer = await fsPromises.readFile(
            req.file.path
        );

        if (
            !hasValidSignature(
                buffer,
                allowedType.type
            )
        ) {
            const error = new Error(
                "File content does not match its declared file type."
            );

            error.statusCode = 400;

            throw error;
        }

        return next();

    } catch (error) {
        // Remove rejected or unreadable uploaded files.
        try {
            await fsPromises.unlink(req.file.path);
        } catch (cleanupError) {
            if (cleanupError.code !== "ENOENT") {
                console.error(
                    "Invalid upload cleanup failed:",
                    cleanupError.message
                );
            }
        }

        console.error(
            "Chat file validation failed:",
            error.message
        );

        return res.status(
            error.statusCode || 500
        ).json({
            success: false,
            message:
                error.statusCode === 400
                    ? error.message
                    : "Unable to validate uploaded file.",
        });
    }
};

export default upload;
