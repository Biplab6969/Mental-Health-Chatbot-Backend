"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createMood = void 0;
const Mood_js_1 = require("../models/Mood.js");
const logger_js_1 = require("../utils/logger.js");
const inngestEvents_js_1 = require("../utils/inngestEvents.js");
const createMood = async (req, res, next) => {
    try {
        const { score, note, context, activities } = req.body;
        const userId = req.user?._id;
        if (!userId) {
            return res.status(401).json({ message: "User not authenticated" });
        }
        const mood = new Mood_js_1.Mood({
            userId,
            score,
            note,
            context,
            activities,
            timestamp: new Date(),
        });
        await mood.save();
        logger_js_1.logger.info(`Mood entry created for user ${userId}`);
        await (0, inngestEvents_js_1.sendMoodUpdateEvent)({
            userId,
            mood: score,
            note,
            context,
            activities,
            timestamp: mood.timestamp,
        });
        res.status(201).json({
            success: true,
            data: mood,
        });
    }
    catch (error) {
        next(error);
    }
};
exports.createMood = createMood;
