"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.logActivity = void 0;
const Activity_js_1 = require("../models/Activity.js");
const logger_js_1 = require("../utils/logger.js");
const inngestEvents_js_1 = require("../utils/inngestEvents.js");
const logActivity = async (req, res, next) => {
    try {
        const { type, name, description, duration, difficulty, feedback } = req.body;
        const userId = req.user?._id;
        if (!userId) {
            return res.status(401).json({ message: "User not authenticated" });
        }
        const activity = new Activity_js_1.Activity({
            userId,
            type,
            name,
            description,
            duration,
            difficulty,
            feedback,
            timestamp: new Date(),
        });
        await activity.save();
        logger_js_1.logger.info(`Activity logged for user ${userId}`);
        await (0, inngestEvents_js_1.sendActivityCompletionEvent)({
            userId,
            id: activity._id,
            type,
            name,
            duration,
            difficulty,
            feedback,
            timestamp: activity.timestamp,
        });
        res.status(201).json({
            success: true,
            data: activity,
        });
    }
    catch (error) {
        next(error);
    }
};
exports.logActivity = logActivity;
