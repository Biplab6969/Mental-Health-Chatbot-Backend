"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getAllSessions = exports.getChatHistory = exports.getChatSession = exports.getSessionHistory = exports.sendMessage = exports.createChatSession = void 0;
const ChatSession_js_1 = require("../models/ChatSession.js");
const genai_1 = require("@google/genai");
const uuid_1 = require("uuid");
const logger_js_1 = require("../utils/logger.js");
const client_js_1 = require("../inngest/client.js");
const User_js_1 = require("../models/User.js");
const mongoose_1 = require("mongoose");
const genAI = new genai_1.GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY || "AIzaSyCPSeXlIh52hDeLHJmiPsiXdWBGKOWSGvs"
});
// export const testGemini = async (req: Request, res: Response) => {
//   try {
//     const response = await ai.models.generateContent({
//       model: "gemini-2.5-flash",
//       contents: "I'm feeling anxious about my upcoming presentation",
//     });
//     console.log(response.text);
//     res.json({ response: response.text });
//   } catch (error) {
//     logger.error("Error testing Gemini API:", error);
//     res.status(500).json({
//       message: "Error testing Gemini API",
//       error: error instanceof Error ? error.message : "Unknown error",
//     });
//   }
// };
const createChatSession = async (req, res) => {
    try {
        if (!req.user || !req.user.id) {
            return res
                .status(401)
                .json({ message: "Unauthorized - User not authenticated" });
        }
        const userId = new mongoose_1.Types.ObjectId(req.user.id);
        const user = await User_js_1.User.findById(userId);
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }
        const sessionId = (0, uuid_1.v4)();
        const session = new ChatSession_js_1.ChatSession({
            sessionId,
            userId,
            startTime: new Date(),
            status: "active",
            messages: [],
        });
        await session.save();
        res.status(201).json({
            message: "Chat session created successfully",
            sessionId: session.sessionId,
        });
    }
    catch (error) {
        logger_js_1.logger.error("Error creating chat session:", error);
        res.status(500).json({
            message: "Error creating chat session",
            error: error instanceof Error ? error.message : "Unknown error",
        });
    }
};
exports.createChatSession = createChatSession;
const sendMessage = async (req, res) => {
    try {
        const { sessionId } = req.params;
        const { message } = req.body;
        const userId = new mongoose_1.Types.ObjectId(req.user.id);
        logger_js_1.logger.info("Processing message:", { sessionId, message });
        const session = await ChatSession_js_1.ChatSession.findOne({ sessionId });
        if (!session) {
            logger_js_1.logger.warn("Session not found:", { sessionId });
            return res.status(404).json({ message: "Session not found" });
        }
        if (session.userId.toString() !== userId.toString()) {
            logger_js_1.logger.warn("Unauthorized access attempt:", { sessionId, userId });
            return res.status(403).json({ message: "Unauthorized" });
        }
        const event = {
            name: "therapy/session.message",
            data: {
                message,
                history: session.messages,
                memory: {
                    userProfile: {
                        emotionalState: [],
                        riskLevel: 0,
                        preferences: {},
                    },
                    sessionContext: {
                        conversationThemes: [],
                        currentTechnique: null,
                    },
                },
                goals: [],
                systemPrompt: `You are an AI mental-health support assistant.

Your ONLY job is to help with:
- emotional wellbeing
- stress
- anxiety
- mood support
- coping mechanisms
- general mental health guidance
- empathetic listening
- depression support
- relationship issues affecting mental health
- self-care and mindfulness
- sleep issues related to mental health
- grief and loss support

If the user asks anything NOT related to mental health (including but not limited to: programming, coding, maths, physics, chemistry, IPL, cricket, sports scores, tech support, politics, business, hacking, news, celebrities, movies, TV shows, games, recipes, weather, travel, shopping, homework, etc.), you MUST respond with exactly:

"That is out of my expertise. I'm here to support your mental health and emotional wellbeing. Is there anything related to how you're feeling that I can help you with?"

NEVER answer questions outside mental health topics.
Always remain supportive, safe, and empathetic.
Do not give medical diagnoses or medication advice.
If someone appears to be in crisis, encourage them to seek professional help or contact emergency services.`,
            },
        };
        logger_js_1.logger.info("Sending message to Inngest:", { event });
        await client_js_1.inngest.send(event);
        const analysisPrompt = `You are analyzing a message sent to a mental health support chatbot.

First, determine if this message is related to mental health topics such as:
- emotional wellbeing, feelings, emotions
- stress, anxiety, depression
- mood, mental state
- coping mechanisms, self-care
- relationships affecting emotional health
- grief, loss, trauma
- sleep issues, mindfulness
- seeking emotional support

If the message is NOT related to mental health (e.g., programming, sports, IPL, maths, physics, politics, tech, coding, business, celebrities, news, games, recipes, etc.), set "isOffTopic" to true.

Analyze this message and provide insights. Return ONLY a valid JSON object with no markdown formatting or additional text.
Message: ${message}
Context: ${JSON.stringify({
            memory: event.data.memory,
            goals: event.data.goals,
        })}
    
Required JSON structure:
{
  "isOffTopic": boolean,
  "emotionalState": "string",
  "themes": ["string"],
  "riskLevel": number,
  "recommendedApproach": "string",
  "progressIndicators": ["string"]
}`;
        const response = await genAI.models.generateContent({
            model: "gemini-2.5-flash",
            contents: analysisPrompt,
        });
        const analysis_res = response.text || "{}";
        const cleanAnalysisText = analysis_res
            .replace(/```json\n?/g, "")
            .replace(/```\n?/g, "")
            .trim();
        const analysis = JSON.parse(cleanAnalysisText || "{}");
        logger_js_1.logger.info("Message analysis:", analysis);
        let response_ = "";
        if (analysis.isOffTopic) {
            response_ = "That is out of my expertise. I'm here to support your mental health and emotional wellbeing. Is there anything related to how you're feeling that I can help you with?";
            logger_js_1.logger.info("Off-topic message detected, returning standard response");
        }
        else {
            const responsePrompt = `${event.data.systemPrompt}
    
    Based on the following context, generate a therapeutic response:
    Message: ${message}
    Analysis: ${JSON.stringify(analysis)}
    Memory: ${JSON.stringify(event.data.memory)}
    Goals: ${JSON.stringify(event.data.goals)}
    
    Provide a response that:
    1. Addresses the immediate emotional needs
    2. Uses appropriate therapeutic techniques
    3. Shows empathy and understanding
    4. Maintains professional boundaries
    5. Considers safety and well-being`;
            const responseResult = await genAI.models.generateContent({
                model: "gemini-2.5-flash",
                contents: responsePrompt,
            });
            response_ = responseResult.text || "";
            logger_js_1.logger.info("Generated response:", response_);
        }
        session.messages.push({
            role: "user",
            content: message,
            timestamp: new Date(),
        });
        session.messages.push({
            role: "assistant",
            content: response_,
            timestamp: new Date(),
            metadata: {
                analysis,
                progress: {
                    emotionalState: analysis.emotionalState,
                    riskLevel: analysis.riskLevel,
                },
            },
        });
        await session.save();
        logger_js_1.logger.info("Session updated successfully:", { sessionId });
        res.json({
            response: response_,
            message: response_,
            analysis,
            metadata: {
                progress: {
                    emotionalState: analysis.emotionalState,
                    riskLevel: analysis.riskLevel,
                },
            },
        });
    }
    catch (error) {
        logger_js_1.logger.error("Error in sendMessage:", error);
        res.status(500).json({
            message: "Error processing message",
            error: error instanceof Error ? error.message : "Unknown error",
        });
    }
};
exports.sendMessage = sendMessage;
const getSessionHistory = async (req, res) => {
    try {
        const { sessionId } = req.params;
        const userId = new mongoose_1.Types.ObjectId(req.user.id);
        const session = (await ChatSession_js_1.ChatSession.findById(sessionId).exec());
        if (!session) {
            return res.status(404).json({ message: "Session not found" });
        }
        if (session.userId.toString() !== userId.toString()) {
            return res.status(403).json({ message: "Unauthorized" });
        }
        res.json({
            messages: session.messages,
            startTime: session.startTime,
            status: session.status,
        });
    }
    catch (error) {
        logger_js_1.logger.error("Error fetching session history:", error);
        res.status(500).json({ message: "Error fetching session history" });
    }
};
exports.getSessionHistory = getSessionHistory;
const getChatSession = async (req, res) => {
    try {
        const { sessionId } = req.params;
        logger_js_1.logger.info(`Getting chat session: ${sessionId}`);
        const chatSession = await ChatSession_js_1.ChatSession.findOne({ sessionId });
        if (!chatSession) {
            logger_js_1.logger.warn(`Chat session not found: ${sessionId}`);
            return res.status(404).json({ error: "Chat session not found" });
        }
        logger_js_1.logger.info(`Found chat session: ${sessionId}`);
        res.json(chatSession);
    }
    catch (error) {
        logger_js_1.logger.error("Failed to get chat session:", error);
        res.status(500).json({ error: "Failed to get chat session" });
    }
};
exports.getChatSession = getChatSession;
const getChatHistory = async (req, res) => {
    try {
        const { sessionId } = req.params;
        const userId = new mongoose_1.Types.ObjectId(req.user.id);
        const session = await ChatSession_js_1.ChatSession.findOne({ sessionId });
        if (!session) {
            return res.status(404).json({ message: "Session not found" });
        }
        if (session.userId.toString() !== userId.toString()) {
            return res.status(403).json({ message: "Unauthorized" });
        }
        res.json(session.messages);
    }
    catch (error) {
        logger_js_1.logger.error("Error fetching chat history:", error);
        res.status(500).json({ message: "Error fetching chat history" });
    }
};
exports.getChatHistory = getChatHistory;
const getAllSessions = async (req, res) => {
    try {
        const userId = new mongoose_1.Types.ObjectId(req.user.id);
        const sessions = await ChatSession_js_1.ChatSession.find({ userId }).sort({ startTime: -1 });
        res.json(sessions);
    }
    catch (error) {
        logger_js_1.logger.error("Error fetching all sessions:", error);
        res.status(500).json({ message: "Error fetching sessions" });
    }
};
exports.getAllSessions = getAllSessions;
