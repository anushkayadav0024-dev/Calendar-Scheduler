const { DateTime } = require("luxon");
const prisma = require("../utils/prisma");
const AppError = require("../utils/appError");
const { getTodayDateString } = require("../utils/availabilitySchemas");
const { isoToRuleDayOfWeek } = require("../utils/weekday");

const DEFAULT_DAY_WINDOW = { startTime: "06:00", endTime: "24:00" };
const MAX_SUGGESTED_SLOTS = 10;

function toMinutes(timeStr) {
  const [hours, minutes] = timeStr.split(":").map(Number);
  return hours * 60 + minutes;
}

function fromMinutes(totalMinutes) {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function addDaysStr(dateStr, days) {
  return DateTime.fromISO(dateStr, { zone: "utc" })
    .plus({ days })
    .toISODate();
}

function mergeWindows(windows) {
  if (windows.length <= 1) return windows;
  const sorted = [...windows]
    .map((w) => ({ start: toMinutes(w.startTime), end: toMinutes(w.endTime) }))
    .filter((w) => w.end > w.start)
    .sort((a, b) => a.start - b.start);

  if (sorted.length === 0) return [];
  const merged = [sorted[0]];

  for (let i = 1; i < sorted.length; i += 1) {
    const prev = merged[merged.length - 1];
    const curr = sorted[i];
    if (curr.start <= prev.end) {
      prev.end = Math.max(prev.end, curr.end);
    } else {
      merged.push(curr);
    }
  }

  return merged.map((w) => ({
    startTime: fromMinutes(w.start),
    endTime: fromMinutes(w.end),
  }));
}

/**
 * Pure: returns merged available time windows [{ startTime, endTime }] for `date`.
 * - An override for `date` always wins over weekly rules.
 * - If the user has NO weekly rules at all, defaults to 06:00-24:00.
 */
function getFreeWindows(date, rules = [], override = null) {
  if (override && override.date === date) {
    if (override.isUnavailable) {
      return [];
    }
    if (override.startTime && override.endTime) {
      return mergeWindows([
        { startTime: override.startTime, endTime: override.endTime },
      ]);
    }
    return [];
  }

  // Fallback so new students with no study hours configured still have a working planner
  if (!rules || rules.length === 0) {
    return [{ ...DEFAULT_DAY_WINDOW }];
  }

  const isoWeekday = DateTime.fromISO(date, { zone: "utc" }).weekday;
  const ruleDay = isoToRuleDayOfWeek(isoWeekday);

  const dayRules = rules
    .filter((rule) => rule.dayOfWeek === ruleDay)
    .map((rule) => ({ startTime: rule.startTime, endTime: rule.endTime }));

  return mergeWindows(dayRules);
}

/**
 * Pure: returns true if ANY part of `task` falls outside every free window.
 * Assumes `windows` come from `getFreeWindows` (merged, sorted).
 */
function isOutsideAvailability(task, windows = []) {
  if (!windows || windows.length === 0) return true;

  const taskStart = toMinutes(task.startTime);
  const taskEnd = toMinutes(task.endTime);

  const merged = mergeWindows(windows);
  const fullyCovered = merged.some(
    (w) => toMinutes(w.startTime) <= taskStart && taskEnd <= toMinutes(w.endTime)
  );

  return !fullyCovered;
}

/**
 * Pure: subtracts non-SKIPPED tasks from each day's free windows and returns up
 * to 10 contiguous free slots of length >= `durationMin` as { date, startTime, endTime }.
 * Never suggests times in the past for `today`.
 *
 * `windows` can be an array [{ date, windows: [{ startTime, endTime }] }]
 * or a plain map { [date]: [{ startTime, endTime }] }.
 */
function findFreeSlots({
  windows,
  tasks = [],
  durationMin,
  fromDate,
  days = 7,
  today = null,
  currentTime = null,
}) {
  const clampedDays = Math.max(1, Math.min(Number(days) || 7, 7));
  const minDuration = Number(durationMin) || 30;

  const windowsByDate = new Map();
  if (Array.isArray(windows)) {
    for (const entry of windows) {
      windowsByDate.set(entry.date, entry.windows || []);
    }
  } else if (windows && typeof windows === "object") {
    for (const [date, dayWindows] of Object.entries(windows)) {
      windowsByDate.set(date, dayWindows || []);
    }
  }

  const tasksByDate = new Map();
  for (const task of tasks) {
    if (task.status === "SKIPPED") continue;
    if (!tasksByDate.has(task.date)) tasksByDate.set(task.date, []);
    tasksByDate.get(task.date).push({
      start: toMinutes(task.startTime),
      end: toMinutes(task.endTime),
    });
  }

  const nowMinutes = currentTime ? toMinutes(currentTime) : null;
  const slots = [];

  for (let i = 0; i < clampedDays && slots.length < MAX_SUGGESTED_SLOTS; i += 1) {
    const date = addDaysStr(fromDate, i);
    if (today && date < today) continue;

    const dayWindows = mergeWindows(windowsByDate.get(date) || []);
    if (dayWindows.length === 0) continue;

    const busyBlocks = (tasksByDate.get(date) || []).sort(
      (a, b) => a.start - b.start
    );

    for (const win of dayWindows) {
      let winStart = toMinutes(win.startTime);
      const winEnd = toMinutes(win.endTime);

      // Never suggest times already in the past on today's date
      if (today && date === today && nowMinutes !== null) {
        winStart = Math.max(winStart, nowMinutes);
      }

      if (winEnd - winStart < minDuration) continue;

      let cursor = winStart;
      for (const busy of busyBlocks) {
        if (busy.end <= cursor) continue;
        if (busy.start >= winEnd) break;

        if (busy.start > cursor && busy.start - cursor >= minDuration) {
          slots.push({
            date,
            startTime: fromMinutes(cursor),
            endTime: fromMinutes(busy.start),
          });
          if (slots.length >= MAX_SUGGESTED_SLOTS) return slots;
        }
        cursor = Math.max(cursor, busy.end);
        if (cursor >= winEnd) break;
      }

      if (winEnd - cursor >= minDuration) {
        slots.push({
          date,
          startTime: fromMinutes(cursor),
          endTime: fromMinutes(winEnd),
        });
        if (slots.length >= MAX_SUGGESTED_SLOTS) return slots;
      }
    }
  }

  return slots;
}

async function getWindowsForRange(userId, { from, to }) {
  const [rules, overrides] = await Promise.all([
    prisma.availabilityRule.findMany({
      where: { userId },
      orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
    }),
    prisma.availabilityOverride.findMany({
      where: { userId, date: { gte: from, lte: to } },
    }),
  ]);

  const overrideMap = new Map(overrides.map((o) => [o.date, o]));
  const days = [];
  let cursor = DateTime.fromISO(from, { zone: "utc" });
  const end = DateTime.fromISO(to, { zone: "utc" });

  while (cursor <= end) {
    const date = cursor.toISODate();
    days.push({
      date,
      windows: getFreeWindows(date, rules, overrideMap.get(date) || null),
    });
    cursor = cursor.plus({ days: 1 });
  }

  return days;
}

async function isTaskOutsideUserAvailability(userId, task) {
  const [rules, override] = await Promise.all([
    prisma.availabilityRule.findMany({ where: { userId } }),
    prisma.availabilityOverride.findFirst({
      where: { userId, date: task.date },
    }),
  ]);
  const windows = getFreeWindows(task.date, rules, override);
  return isOutsideAvailability(task, windows);
}

async function getSuggestedSlots(userId, { durationMin, fromDate, days }, options = {}) {
  const nowDt = DateTime.now().setZone(options.userTimezone || "UTC");
  const today = options.today || nowDt.toISODate();
  const currentTime = options.currentTime || nowDt.toFormat("HH:mm");
  const startDate = fromDate || today;
  const clampedDays = Math.max(1, Math.min(Number(days) || 7, 7));
  const endDate = addDaysStr(startDate, clampedDays - 1);

  const [windowsDays, tasks] = await Promise.all([
    getWindowsForRange(userId, { from: startDate, to: endDate }),
    prisma.task.findMany({
      where: {
        userId,
        date: { gte: startDate, lte: endDate },
        status: { not: "SKIPPED" },
      },
      select: { date: true, startTime: true, endTime: true, status: true },
    }),
  ]);

  return findFreeSlots({
    windows: windowsDays,
    tasks,
    durationMin,
    fromDate: startDate,
    days: clampedDays,
    today,
    currentTime,
  });
}

async function getWeeklyRules(userId) {
  return prisma.availabilityRule.findMany({
    where: { userId },
    orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
  });
}

// Replaces all weekly rules for a host atomically inside a single transaction.
// If inserting any new rule fails, the delete is rolled back so data isn't lost.
async function replaceWeeklyRules(userId, rules) {
  return prisma.$transaction(async (tx) => {
    await tx.availabilityRule.deleteMany({
      where: { userId },
    });

    if (rules.length > 0) {
      await tx.availabilityRule.createMany({
        data: rules.map((rule) => ({
          userId,
          dayOfWeek: rule.dayOfWeek,
          startTime: rule.startTime,
          endTime: rule.endTime,
        })),
      });
    }

    return tx.availabilityRule.findMany({
      where: { userId },
      orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
    });
  });
}

async function listUpcomingOverrides(userId) {
  return prisma.availabilityOverride.findMany({
    where: {
      userId,
      date: {
        gte: getTodayDateString(),
      },
    },
    orderBy: { date: "asc" },
  });
}

async function createOverride(userId, { date, isUnavailable, startTime, endTime }) {
  // Guard against duplicate overrides for the same date
  const existing = await prisma.availabilityOverride.findFirst({
    where: { userId, date },
  });

  if (existing) {
    throw new AppError(
      409,
      `An override already exists for ${date}. Delete it first to add a new one.`
    );
  }

  return prisma.availabilityOverride.create({
    data: {
      userId,
      date,
      isUnavailable,
      startTime: isUnavailable ? null : startTime,
      endTime: isUnavailable ? null : endTime,
    },
  });
}

async function deleteOverride(userId, overrideId) {
  // Scope query to userId and return 404 for both missing and foreign overrides
  const existing = await prisma.availabilityOverride.findFirst({
    where: {
      id: overrideId,
      userId,
    },
  });

  if (!existing) {
    throw new AppError(404, "Override not found");
  }

  await prisma.availabilityOverride.delete({
    where: { id: existing.id },
  });
}

module.exports = {
  DEFAULT_DAY_WINDOW,
  getFreeWindows,
  isOutsideAvailability,
  findFreeSlots,
  getWindowsForRange,
  isTaskOutsideUserAvailability,
  getSuggestedSlots,
  getWeeklyRules,
  replaceWeeklyRules,
  listUpcomingOverrides,
  createOverride,
  deleteOverride,
};
