const { DateTime } = require("luxon");
const prisma = require("../utils/prisma");
const defaultMailService = require("./mail.service");
const { getDueReminders } = require("./reminder.service");
const { TASK_WITH_CATEGORY_INCLUDE } = require("./conflict.service");

const INTERVAL_MS = 60 * 1000;
let timer = null;
let isRunning = false;

function buildReminderEmail({ task, clientUrl }) {
  const subject = `Time to start: ${task.title} at ${task.startTime}`;
  const categoryLine = task.categoryName
    ? `Category: ${task.categoryName}\n`
    : "";
  const text = [
    `Hi,`,
    ``,
    `Your scheduled study block is starting soon:`,
    ``,
    `Task: ${task.title}`,
    `Time: ${task.date} · ${task.startTime}–${task.endTime}`,
    `${categoryLine}Open planner: ${clientUrl}/planner`,
  ].join("\n");

  return { subject, text };
}

/**
 * Runs one pass of the reminder scheduler.
 * Exported separately so Jest tests can call it with a fixed `now` and mocked `mailService`.
 */
async function runReminderTick({
  now = new Date(),
  mailService = defaultMailService,
  clientUrl = process.env.CLIENT_URL || "http://localhost:5174",
} = {}) {
  if (isRunning) {
    return { skippedOverlap: true, sent: 0 };
  }

  isRunning = true;
  let sent = 0;

  try {
    const users = await prisma.user.findMany({
      where: { emailReminders: true },
      select: { id: true, email: true, timezone: true },
    });

    for (const user of users) {
      try {
        const zone = user.timezone || "UTC";
        const nowDt = DateTime.fromJSDate(new Date(now), { zone });
        const yesterday = nowDt.minus({ days: 1 }).toISODate();
        const tomorrow = nowDt.plus({ days: 1 }).toISODate();

        const tasks = await prisma.task.findMany({
          where: {
            userId: user.id,
            status: "PENDING",
            reminderSentAt: null,
            date: { gte: yesterday, lte: tomorrow },
          },
          include: TASK_WITH_CATEGORY_INCLUDE,
        });

        const dueReminders = getDueReminders({
          tasks,
          now: nowDt,
          timezone: zone,
        });

        for (const reminder of dueReminders) {
          try {
            const { subject, text } = buildReminderEmail({
              task: reminder,
              clientUrl,
            });
            await mailService.sendMail({
              to: user.email,
              subject,
              text,
            });
            await prisma.task.update({
              where: { id: reminder.taskId },
              data: { reminderSentAt: new Date(now) },
            });
            sent += 1;
          } catch (taskErr) {
            console.error(
              `[ReminderScheduler] Failed for task ${reminder.taskId}:`,
              taskErr.message
            );
          }
        }
      } catch (userErr) {
        console.error(
          `[ReminderScheduler] Failed for user ${user.id}:`,
          userErr.message
        );
      }
    }

    return { skippedOverlap: false, sent };
  } finally {
    isRunning = false;
  }
}

function startReminderScheduler() {
  if (process.env.REMINDER_SCHEDULER === "off") {
    console.log("[ReminderScheduler] Disabled via REMINDER_SCHEDULER=off");
    return null;
  }
  if (timer) return timer;

  timer = setInterval(() => {
    runReminderTick().catch((err) => {
      console.error("[ReminderScheduler] Unhandled tick error:", err.message);
    });
  }, INTERVAL_MS);

  // Allow Node to exit cleanly even if the interval is active
  if (typeof timer.unref === "function") {
    timer.unref();
  }

  console.log("[ReminderScheduler] Started (every 60s)");
  return timer;
}

function stopReminderScheduler() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

module.exports = {
  buildReminderEmail,
  runReminderTick,
  startReminderScheduler,
  stopReminderScheduler,
};
