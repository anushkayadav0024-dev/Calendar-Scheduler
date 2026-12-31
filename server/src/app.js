const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const authRoutes = require("./routes/auth.routes");
const categoryRoutes = require("./routes/category.routes");
const taskRoutes = require("./routes/task.routes");
const recurrenceRoutes = require("./routes/recurrence.routes");
const plannerRoutes = require("./routes/planner.routes");
const summaryRoutes = require("./routes/summary.routes");
const reminderRoutes = require("./routes/reminder.routes");
const { notFoundHandler, errorHandler } = require("./middleware/errorHandler");

const app = express();

// Trust Render's reverse proxy so express-rate-limit uses the real client IP
app.set("trust proxy", 1);

// Adds secure HTTP response headers (X-Content-Type-Options, etc.)
app.use(helmet());

// Allows the React frontend origin to call this API
const allowedOrigin = process.env.CLIENT_URL || "http://localhost:5173";
app.use(
  cors({
    origin: allowedOrigin,
    credentials: true,
  })
);

// Parses incoming JSON request bodies into req.body
app.use(express.json());

// Health check endpoint to verify the server is running
app.get("/api/health", (req, res) => {
  res.status(200).json({ status: "ok" });
});

// Authentication routes (rate-limited inside auth.routes.js)
app.use("/api/auth", authRoutes);

// Category CRUD routes (protected inside category.routes.js)
app.use("/api/categories", categoryRoutes);

// Task CRUD, move, copy-day, and conflict checking (protected inside task.routes.js)
app.use("/api/tasks", taskRoutes);

// Recurring task series CRUD & generation (protected inside recurrence.routes.js)
app.use("/api/recurrences", recurrenceRoutes);

// 7-day rolling overview, repeat-day, and resolve-unfinished (protected inside planner.routes.js)
app.use("/api/planner", plannerRoutes);

// Weekly summary analytics (protected inside summary.routes.js)
app.use("/api/summary", summaryRoutes);

// Browser & email reminder routes (protected inside reminder.routes.js)
app.use("/api/reminders", reminderRoutes);

// 404 handler for unknown routes (must come after all real routes)
app.use(notFoundHandler);

// Centralized error handler (must be the last middleware)
app.use(errorHandler);

module.exports = app;
