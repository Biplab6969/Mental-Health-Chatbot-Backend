import express from "express";
import {
  createChatSession,
  getChatSession,
  sendMessage,
  getChatHistory,
  getAllSessions,
} from "../controllers/chat.js";
import { auth } from "../middleware/auth.js";

const router = express.Router();
router.use(auth);
router.get("/sessions", getAllSessions);
router.post("/sessions", createChatSession);

// // Test Gemini API
// router.get("/test-gemini", testGemini);

router.get("/sessions/:sessionId", getChatSession);
router.post("/sessions/:sessionId/messages", sendMessage);
router.get("/sessions/:sessionId/history", getChatHistory);

export default router;

// let response = pm.response.json()
// pm.globals.set("access_token", response.access_token)
