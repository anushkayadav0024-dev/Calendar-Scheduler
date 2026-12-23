const { DateTime } = require("luxon");
const prisma = require("../utils/prisma");
const { TASK_WITH_CATEGORY_INCLUDE } = require("./conflict.service");

const GRACE_MINUTES = 5;

/**
 * Pure reminder calculator (no DB access).
 * A task is due when:
 * - status === "PENDING"
 * - remindBeforeMin is not null AND > 0 ("no reminder" = 0 or null)
 * - reminderTime <= now < startTime + 5 minutes (evaluated in `timezone`)
 *
 * Returns matching tasks sorted by start time with `minutesUntilStart`.
 */
function getDueReminders({ tasks = [], now, timezone = "UTC" }) {
  const safeZone = timezone || "UTC";
  const nowDt = DateTime.isDateTime(now)
    ? now.setZone(safeZone)
    : now instanceof Date
      ? DateTime.fromJSDate(now, { zone: safeZone })
      : DateTime.fromISO(String(now), { zone: safeZone });

  if (!nowDt.isValid) return [];

  const nowMillis = nowDt.toMillis();
  const due = [];

  for (const task of tasks) {
    if (task.status !== "PENDING") continue;
    // 0 or null means "no reminder"
    if (
      task.remindBeforeMin === null ||
      task.remindBeforeMin === undefined ||
      task.remindBeforeMin <= 0
    ) {
      continue;
    }

    const startDt = DateTime.fromISO(`${task.date}T${task.startTime}`, {
      zone: safeZone,
    });
    if (!startDt.isValid) continue;

    const reminderMillis = startDt
      .minus({ minutes: task.remindBeforeMin })
      .toMillis();
    const graceEndMillis = startDt.plus({ minutes: GRACE_MINUTES }).toMillis();

    if (nowMillis >= reminderMillis && nowMillis < graceEndMillis) {
      const minutesUntilStart = Math.round(
        (startDt.toMillis() - nowMillis) / 60000
      );
      due.push({
        taskId: task.id,
        title: task.title,
        date: task.date,
        startTime: task.startTime,
        endTime: task.endTime,
        categoryName: task.category?.name || null,
        color: task.category?.color || null,
        minutesUntilStart,
        reminderSentAt: task.reminderSentAt || null,
      });
    }
  }

  return due.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.startTime.localeCompare(b.startTime);
  });
}

async function getDueRemindersForUser(userId, options = {}) {
  let timezone = options.userTimezone;
  if (!timezone) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { timezone: true },
    });
    timezone = user?.timezone || "UTC";
  }

  const nowDt = options.now
    ? DateTime.fromJSDate(new Date(options.now), { zone: timezone })
    : DateTime.now().setZone(timezone);

  const yesterday = nowDt.minus({ days: 1 }).toISODate();
  const tomorrow = nowDt.plus({ days: 1 }).toISODate();

  const tasks = await prisma.task.findMany({
    where: {
      userId,
      status: "PENDING",
      date: { gte: yesterday, lte: tomorrow },
    },
    include: TASK_WITH_CATEGORY_INCLUDE,
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
  });

  const reminders = getDueReminders({ tasks, now: nowDt, timezone }).map(
    ({ reminderSentAt, ...rest }) => rest
  );

  return reminders;
}

module.exports = {
  GRACE_MINUTES,
  getDueReminders,
  getDueRemindersForUser,
};
