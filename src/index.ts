import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import dotenv from "dotenv";
import { serve } from "inngest/express";
import { errorHandler } from "./middleware/errorHandler.js";
import { logger } from "./utils/logger.js";
import authRouter from "./routes/auth.js";
import chatRouter from "./routes/chat.js";
import moodRouter from "./routes/mood.js";
import activityRouter from "./routes/activity.js";
import { connectDB } from "./utils/db.js";
import { inngest } from "./inngest/client.js";
import { functions as inngestFunctions } from "./inngest/functions.js";



dotenv.config();
const app = express();
app.use(helmet()); 
app.use(cors()); 
app.use(express.json()); 
app.use(morgan("dev")); 
app.use(
  "/api/inngest",
  serve({ client: inngest, functions: inngestFunctions })
);
app.get("/health", (req, res) => {
  res.json({ status: "ok", message: "Server is running" });
});

app.use("/auth", authRouter);
app.use("/chat", chatRouter);
app.use("/api/mood", moodRouter);
app.use("/api/activity", activityRouter);


app.use(errorHandler);
const startServer = async () => {
  try {
    await connectDB();
    const PORT = process.env.PORT || 3001;
    app.listen(PORT, () => {
      logger.info(`Server is running on port ${PORT}`);
      logger.info(
        `Inngest endpoint available at http://localhost:${PORT}/api/inngest`
      );
    });
  } catch (error) {
    logger.error("Failed to start server:", error);
    process.exit(1);
  }
};

startServer();
