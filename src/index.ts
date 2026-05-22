require("ts-node/register/transpile-only");

const express = require("express") as typeof import("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const dotenv = require("dotenv");
const { serve } = require("inngest/express");
const { errorHandler } = require("./middleware/errorHandler");
const { logger } = require("./utils/logger");
const authRouter = require("./routes/auth").default;
const chatRouter = require("./routes/chat").default;
const moodRouter = require("./routes/mood").default;
const activityRouter = require("./routes/activity").default;
const { connectDB } = require("./utils/db");
const { inngest } = require("./inngest/client");
const { functions: inngestFunctions } = require("./inngest/functions");

type ExpressRequest = import("express").Request;
type ExpressResponse = import("express").Response;

dotenv.config();

const app: ReturnType<typeof express> = express();

app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(morgan("dev"));
app.use(
  "/api/inngest",
  serve({ client: inngest, functions: inngestFunctions })
);
app.get("/health", (req: ExpressRequest, res: ExpressResponse) => {
  res.json({ status: "ok", message: "Server is running" });
});

app.use("/auth", authRouter);
app.use("/chat", chatRouter);
app.use("/api/mood", moodRouter);
app.use("/api/activity", activityRouter);

app.use(errorHandler);

const startServer = async (): Promise<void> => {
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

void startServer();
