const dotenv = require("dotenv");
const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const {
  getHealthStatus,
  seedDefaultQuizzes,
} = require("./controllers/quizController");
const quizRoutes = require("./routes/quizRoutes");
const { notFound, errorHandler } = require("./middleware/errorMiddleware");

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";

const allowedOrigins = CLIENT_URL.split(",")
  .map((origin) => origin.trim().replace(/\/$/, ""))
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // Allow requests with no Origin header (curl, healthchecks, same-origin proxy)
      if (!origin) return callback(null, true);

      const normalized = origin.replace(/\/$/, "");
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }

      const corsError = new Error("CORS origin not allowed");
      corsError.statusCode = 403;
      return callback(corsError);
    },
  })
);

app.use(express.json({ limit: "250kb" }));

app.get("/api/health", getHealthStatus);
app.use("/api/quizzes", quizRoutes);

app.use(notFound);
app.use(errorHandler);

async function startServer() {
  try {
    await connectDB();
    await seedDefaultQuizzes();
    app.listen(PORT, () => {
      console.log(`Online Quiz API running on port ${PORT}`);
    });
  } catch (err) {
    console.error("Failed to start server:", err.message);
    process.exit(1);
  }
}

startServer();
