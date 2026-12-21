const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const authRoutes = require("./routes/auth.routes");
const eventTypeRoutes = require("./routes/eventType.routes");
const availabilityRoutes = require("./routes/availability.routes");
const publicRoutes = require("./routes/public.routes");
const { notFoundHandler, errorHandler } = require("./middleware/errorHandler");

const app = express();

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

// Event type CRUD routes (protected inside eventType.routes.js)
app.use("/api/event-types", eventTypeRoutes);

// Host availability rules & date overrides (protected inside availability.routes.js)
app.use("/api/availability", availabilityRoutes);

// Public host profile & event type lookup (no auth, rate-limited inside public.routes.js)
app.use("/api/public", publicRoutes);

// 404 handler for unknown routes (must come after all real routes)
app.use(notFoundHandler);

// Centralized error handler (must be the last middleware)
app.use(errorHandler);

module.exports = app;
