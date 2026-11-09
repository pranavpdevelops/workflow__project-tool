
import Message from "../models/Message.js";
import User from "../models/User.js";

export const uploadChatAttachment = async (req, res, next) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please select a file to upload",
            });
        }

        const conversation = req.conversation;

        const receiverId = conversation.participants.find(
            (participant) =>
                participant.toString() !== req.user._id.toString()
        );

        const receiver = await User.findOne({
            _id: receiverId,
            isActive: true,
        });

        if (!receiver) {
            return res.status(404).json({
                success: false,
                message: "Conversation receiver not found",
            });
        }

        const isImage = req.file.mimetype.startsWith("image/");

        const attachment = {
            url: `/uploads/chat/${req.file.filename}`,
            originalName: req.file.originalname,
            mimeType: req.file.mimetype,
            size: req.file.size,
        };

        const message = await Message.create({
            conversation: conversation._id,
            sender: req.user._id,
            receiver: receiver._id,
            type: isImage ? "image" : "file",
            content: "",
            attachments: [attachment],
        });

        conversation.lastMessage = message._id;
        conversation.lastMessageAt = new Date();
        await conversation.save();

        const populatedMessage = await Message.findById(message._id)
            .populate("sender", "name email role")
            .populate("receiver", "name email role");

        const io = req.app.get("io");

        if (io) {
            io.to(`conversation:${conversation._id}`).emit(
                "new_message",
                populatedMessage
            );
        }

        return res.status(201).json({
            success: true,
            message: "Attachment sent successfully",
            data: populatedMessage,
        });
    } catch (error) {
        next(error);
    }
};
