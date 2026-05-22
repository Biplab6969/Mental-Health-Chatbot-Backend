"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.functions = exports.generateActivityRecommendations = exports.analyzeTherapySession = exports.processChatMessage = void 0;
const client_js_1 = require("./client.js");
const logger_js_1 = require("../utils/logger.js");
const genai_1 = require("@google/genai");
const genAI = new genai_1.GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY || "AIzaSyCPSeXlIh52hDeLHJmiPsiXdWBGKOWSGvs"
});
exports.processChatMessage = client_js_1.inngest.createFunction({
    id: "process-chat-message",
}, { event: "therapy/session.message" }, async ({ event, step }) => {
    try {
        const { message, history, memory = {
            userProfile: {
                emotionalState: [],
                riskLevel: 0,
                preferences: {},
            },
            sessionContext: {
                conversationThemes: [],
                currentTechnique: null,
            },
        }, goals = [], systemPrompt, } = event.data;
        logger_js_1.logger.info("Processing chat message:", {
            message,
            historyLength: history?.length,
        });
        const analysis = await step.run("analyze-message", async () => {
            try {
                const prompt = `You are analyzing a message sent to a mental health support chatbot.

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
Context: ${JSON.stringify({ memory, goals })}
          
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
                    contents: prompt,
                });
                const text = response.text || "";
                logger_js_1.logger.info("Received analysis from Gemini:", { text });
                const cleanText = text.replace(/```json\n|\n```/g, "").trim();
                const parsedAnalysis = JSON.parse(cleanText || '{}');
                logger_js_1.logger.info("Successfully parsed analysis:", parsedAnalysis);
                return parsedAnalysis;
            }
            catch (error) {
                logger_js_1.logger.error("Error in message analysis:", { error, message });
                return {
                    isOffTopic: false,
                    emotionalState: "neutral",
                    themes: [],
                    riskLevel: 0,
                    recommendedApproach: "supportive",
                    progressIndicators: [],
                };
            }
        });
        const updatedMemory = await step.run("update-memory", async () => {
            if (analysis.emotionalState) {
                memory.userProfile.emotionalState.push(analysis.emotionalState);
            }
            if (analysis.themes) {
                memory.sessionContext.conversationThemes.push(...analysis.themes);
            }
            if (analysis.riskLevel) {
                memory.userProfile.riskLevel = analysis.riskLevel;
            }
            return memory;
        });
        if (analysis.riskLevel > 4) {
            await step.run("trigger-risk-alert", async () => {
                logger_js_1.logger.warn("High risk level detected in chat message", {
                    message,
                    riskLevel: analysis.riskLevel,
                });
            });
        }
        const response = await step.run("generate-response", async () => {
            try {
                if (analysis.isOffTopic) {
                    return "That is out of my expertise. I'm here to support your mental health and emotional wellbeing. Is there anything related to how you're feeling that I can help you with?";
                }
                const mentalHealthSystemPrompt = systemPrompt || `You are an AI mental-health support assistant.

Your ONLY job is to help with:
- emotional wellbeing
- stress
- anxiety
- mood support
- coping mechanisms
- general mental health guidance
- empathetic listening

Always remain supportive, safe, and empathetic.
Do not give medical diagnoses or medication advice.`;
                const prompt = `${mentalHealthSystemPrompt}
          
          Based on the following context, generate a therapeutic response:
          Message: ${message}
          Analysis: ${JSON.stringify(analysis)}
          Memory: ${JSON.stringify(memory)}
          Goals: ${JSON.stringify(goals)}
          
          Provide a response that:
          1. Addresses the immediate emotional needs
          2. Uses appropriate therapeutic techniques
          3. Shows empathy and understanding
          4. Maintains professional boundaries
          5. Considers safety and well-being`;
                const response = await genAI.models.generateContent({
                    model: "gemini-2.5-flash",
                    contents: prompt,
                });
                const responseText = response.text?.trim();
                logger_js_1.logger.info("Generated response:", { responseText });
                return responseText;
            }
            catch (error) {
                logger_js_1.logger.error("Error generating response:", { error, message });
                return "I'm here to support you. Could you tell me more about what's on your mind?";
            }
        });
        return {
            response,
            analysis,
            updatedMemory,
        };
    }
    catch (error) {
        logger_js_1.logger.error("Error in chat message processing:", {
            error,
            message: event.data.message,
        });
        return {
            response: "I'm here to support you. Could you tell me more about what's on your mind?",
            analysis: {
                emotionalState: "neutral",
                themes: [],
                riskLevel: 0,
                recommendedApproach: "supportive",
                progressIndicators: [],
            },
            updatedMemory: event.data.memory,
        };
    }
});
exports.analyzeTherapySession = client_js_1.inngest.createFunction({ id: "analyze-therapy-session" }, { event: "therapy/session.created" }, async ({ event, step }) => {
    try {
        const sessionContent = await step.run("get-session-content", async () => {
            return event.data.notes || event.data.transcript;
        });
        const analysis = await step.run("analyze-with-gemini", async () => {
            const prompt = `Analyze this therapy session and provide insights:
        Session Content: ${sessionContent}
        
        Please provide:
        1. Key themes and topics discussed
        2. Emotional state analysis
        3. Potential areas of concern
        4. Recommendations for follow-up
        5. Progress indicators
        
        Format the response as a JSON object.`;
            const response = await genAI.models.generateContent({
                model: "gemini-2.5-flash",
                contents: prompt,
            });
            const responseText = response.text?.trim();
            return JSON.parse(responseText || '{}');
        });
        await step.run("store-analysis", async () => {
            logger_js_1.logger.info("Session analysis stored successfully");
            return analysis;
        });
        if (analysis.areasOfConcern?.length > 0) {
            await step.run("trigger-concern-alert", async () => {
                logger_js_1.logger.warn("Concerning indicators detected in session analysis", {
                    sessionId: event.data.sessionId,
                    concerns: analysis.areasOfConcern,
                });
            });
        }
        return {
            message: "Session analysis completed",
            analysis,
        };
    }
    catch (error) {
        logger_js_1.logger.error("Error in therapy session analysis:", error);
        throw error;
    }
});
exports.generateActivityRecommendations = client_js_1.inngest.createFunction({ id: "generate-activity-recommendations" }, { event: "mood/updated" }, async ({ event, step }) => {
    try {
        const userContext = await step.run("get-user-context", async () => {
            return {
                recentMoods: event.data.recentMoods,
                completedActivities: event.data.completedActivities,
                preferences: event.data.preferences,
            };
        });
        const recommendations = await step.run("generate-recommendations", async () => {
            const prompt = `Based on the following user context, generate personalized activity recommendations:
        User Context: ${JSON.stringify(userContext)}
        
        Please provide:
        1. 3-5 personalized activity recommendations
        2. Reasoning for each recommendation
        3. Expected benefits
        4. Difficulty level
        5. Estimated duration
        
        Format the response as a JSON object.`;
            const response = await genAI.models.generateContent({
                model: "gemini-2.5-flash",
                contents: prompt,
            });
            const text = response.text || "{}";
            const cleanText = text
                .replace(/```json\n?/g, "")
                .replace(/```\n?/g, "")
                .trim();
            return JSON.parse(cleanText || "{}");
        });
        await step.run("store-recommendations", async () => {
            logger_js_1.logger.info("Activity recommendations stored successfully");
            return recommendations;
        });
        return {
            message: "Activity recommendations generated",
            recommendations,
        };
    }
    catch (error) {
        logger_js_1.logger.error("Error generating activity recommendations:", error);
        throw error;
    }
});
exports.functions = [
    exports.processChatMessage,
    exports.analyzeTherapySession,
    exports.generateActivityRecommendations,
];
