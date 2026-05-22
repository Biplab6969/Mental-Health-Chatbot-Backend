"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const chat_js_1 = require("../controllers/chat.js");
const auth_js_1 = require("../middleware/auth.js");
const router = express_1.default.Router();
router.use(auth_js_1.auth);
router.get("/sessions", chat_js_1.getAllSessions);
router.post("/sessions", chat_js_1.createChatSession);
// // Test Gemini API
// router.get("/test-gemini", testGemini);
router.get("/sessions/:sessionId", chat_js_1.getChatSession);
router.post("/sessions/:sessionId/messages", chat_js_1.sendMessage);
router.get("/sessions/:sessionId/history", chat_js_1.getChatHistory);
exports.default = router;
// let response = pm.response.json()
// pm.globals.set("access_token", response.access_token)
