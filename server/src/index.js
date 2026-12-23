// Load environment variables from server/.env before importing app modules
require("dotenv").config();

const app = require("./app");
const prisma = require("./utils/prisma");
const {
  startReminderScheduler,
  stopReminderScheduler,
} = require("./services/reminderScheduler");

const PORT = Number(process.env.PORT) || 5000;

const server = app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  startReminderScheduler();
});

// Cleanly close HTTP server, scheduler, and database connection when stopping
async function shutdown(signal) {
  console.log(`\n${signal} received. Shutting down gracefully...`);
  stopReminderScheduler();
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
