import express from "express";
import { auth } from "../middleware/auth.js";
import { createMood } from "../controllers/moodController.js";

const router = express.Router();
router.use(auth);
router.post("/", createMood);

export default router;
