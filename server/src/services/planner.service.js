const { DateTime } = require("luxon");
const prisma = require("../utils/prisma");
const AppError = require("../utils/appError");
const {
  TASK_WITH_CATEGORY_INCLUDE,
  timeToMinutes,
  timesOverlap,
} = require("./conflict.service");
const { minutesToTime } = require("../utils/dateTime");
const {
  getTodayInUserTimezone,
  addDaysToDateStr,
  ensureHorizon,
} = require("./recurrence.service");

const DEFAULT_DAY_START_MIN = 6 * 60; // 06:00
const DEFAULT_DAY_END_MIN = 24 * 60; // 24:00
const MAX_SUGGESTED_SLOTS = 10;

/**
 * Pure: finds up to 10 free contiguous slots of at least `durationMin` minutes
 * within 06:00–24:00 for each of the next `days` days (max 7), subtracting
 * non-SKIPPED tasks and never suggesting past times for today.
 */
function findFreeSlots({
  tasks = [],
  durationMin,
  fromDate,
  days = 7,
  today = null,
  currentTime = null,
}) {
  const clampedDays = Math.max(1, Math.min(Number(days) || 7, 7));
  const minDuration = Number(durationMin) || 30;
  const nowMinutes = currentTime ? timeToMinutes(currentTime) : null;

  const tasksByDate = new Map();
  for (const task of tasks) {
    if (task.status === "SKIPPED") continue;
    if (!tasksByDate.has(task.date)) tasksByDate.set(task.date, []);
    tasksByDate.get(task.date).push({
      start: timeToMinutes(task.startTime),
      end: timeToMinutes(task.endTime),
    });
  }

  const slots = [];
  for (let i = 0; i < clampedDays && slots.length < MAX_SUGGESTED_SLOTS; i += 1) {
    const date = addDaysToDateStr(fromDate, i);
    if (today && date < today) continue;

    let winStart = DEFAULT_DAY_START_MIN;
    const winEnd = DEFAULT_DAY_END_MIN;
    if (today && date === today && nowMinutes !== null) {
      winStart = Math.max(winStart, nowMinutes);
    }
    if (winEnd - winStart < minDuration) continue;

    const busyBlocks = (tasksByDate.get(date) || []).sort(
      (a, b) => a.start - b.start
    );

    let cursor = winStart;
    for (const busy of busyBlocks) {
      if (busy.end <= cursor) continue;
      if (busy.start >= winEnd) break;

      if (busy.start > cursor && busy.start - cursor >= minDuration) {
        slots.push({
          date,
          startTime: minutesToTime(cursor),
          endTime: minutesToTime(busy.start),
        });
        if (slots.length >= MAX_SUGGESTED_SLOTS) return slots;
      }
      cursor = Math.max(cursor, busy.end);
      if (cursor >= winEnd) break;
    }

    if (winEnd - cursor >= minDuration) {
      slots.push({
        date,
        startTime: minutesToTime(cursor),
        endTime: minutesToTime(winEnd),
      });
    }
  }

  return slots;
}

async function getSuggestedSlots(
  userId,
  { durationMin, fromDate, days },
  options = {}
) {
  const nowDt = DateTime.now().setZone(options.userTimezone || "UTC");
  const today = options.today || nowDt.toISODate();
  const currentTime = options.currentTime || nowDt.toFormat("HH:mm");
  const startDate = fromDate || today;
  const clampedDays = Math.max(1, Math.min(Number(days) || 7, 7));
  const endDate = addDaysToDateStr(startDate, clampedDays - 1);

  const tasks = await prisma.task.findMany({
    where: {
      userId,
      date: { gte: startDate, lte: endDate },
      status: { not: "SKIPPED" },
    },
    select: { date: true, startTime: true, endTime: true, status: true },
  });

  return findFreeSlots({
    tasks,
    durationMin,
    fromDate: startDate,
    days: clampedDays,
    today,
    currentTime,
  });
}

function taskDuplicateKey(task) {
  return [task.title.trim(), task.startTime, task.endTime].join("||");
}

function collectConflicts(sourceTasks, targetTasks) {
  const conflictMap = new Map();
  for (const src of sourceTasks) {
    for (const target of targetTasks) {
      if (
        src.date === target.date &&
        src.id !== target.id &&
        timesOverlap(
          src.startTime,
          src.endTime,
          target.startTime,
          target.endTime
        )
      ) {
        conflictMap.set(target.id, target);
      }
    }
  }
  return Array.from(conflictMap.values());
}

/**
 * Returns a 7-day rolling overview starting at `startDate` (defaults to today
 * in the user's timezone), plus unfinished PENDING tasks from the past 7 days
 * grouped by date, and the first empty day in the 7-day window.
 */
async function getOverview(userId, options = {}) {
  const today =
    options.today || getTodayInUserTimezone(options.userTimezone || "UTC");
  const startDate = options.date || today;
  const endDate = addDaysToDateStr(startDate, 6);

  try {
    await ensureHorizon(userId, {
      userTimezone: options.userTimezone,
      today,
      untilDate: endDate,
    });
  } catch (err) {
    console.error("ensureHorizon failed in getOverview:", err);
  }

  const pastStart = addDaysToDateStr(today, -7);
  const pastEnd = addDaysToDateStr(today, -1);

  const [rangeTasks, pastPending] = await Promise.all([
    prisma.task.findMany({
      where: {
        userId,
        date: { gte: startDate, lte: endDate },
      },
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
    }),
    prisma.task.findMany({
      where: {
        userId,
        date: { gte: pastStart, lte: pastEnd },
        status: "PENDING",
      },
      include: TASK_WITH_CATEGORY_INCLUDE,
      orderBy: [{ date: "desc" }, { startTime: "asc" }],
    }),
  ]);

  const byDate = new Map();
  for (const task of rangeTasks) {
    if (!byDate.has(task.date)) byDate.set(task.date, []);
    byDate.get(task.date).push(task);
  }

  const days = [];
  let nextEmptyDay = null;
  for (let i = 0; i < 7; i += 1) {
    const date = addDaysToDateStr(startDate, i);
    const dayTasks = byDate.get(date) || [];
    const activeTasks = dayTasks.filter((t) => t.status !== "SKIPPED");
    const plannedMinutes = activeTasks.reduce(
      (sum, t) =>
        sum + Math.max(0, timeToMinutes(t.endTime) - timeToMinutes(t.startTime)),
      0
    );
    const doneCount = dayTasks.filter((t) => t.status === "DONE").length;
    const isEmpty = activeTasks.length === 0;

    if (isEmpty && !nextEmptyDay) {
      nextEmptyDay = date;
    }

    days.push({
      date,
      taskCount: activeTasks.length,
      plannedMinutes,
      doneCount,
      isEmpty,
    });
  }

  // Group past unfinished PENDING tasks by date
  const pastMap = new Map();
  for (const task of pastPending) {
    if (!pastMap.has(task.date)) pastMap.set(task.date, []);
    pastMap.get(task.date).push(task);
  }
  const unfinishedFromPast = Array.from(pastMap.entries()).map(
    ([date, tasks]) => ({ date, tasks })
  );

  return {
    days,
    unfinishedFromPast,
    nextEmptyDay,
  };
}

/**
 * Copies all tasks from `fromDate` to each unique date in `toDates` (skipping
 * exact duplicates with the same title, startTime, endTime). Always creates
 * copied tasks as PENDING.
 */
async function repeatDay(userId, { fromDate, toDates }, options = {}) {
  const today =
    options.today || getTodayInUserTimezone(options.userTimezone || "UTC");

  if (toDates.some((d) => d < today)) {
    throw new AppError(400, "You can't schedule tasks on past days.");
  }

  const uniqueTargets = Array.from(new Set(toDates)).filter(
    (d) => d !== fromDate
  );

  if (uniqueTargets.length === 0) {
    return { copied: 0, skipped: 0, conflicts: [] };
  }

  const result = await prisma.$transaction(async (tx) => {
    const sourceTasks = await tx.task.findMany({
      where: { userId, date: fromDate },
      orderBy: { startTime: "asc" },
    });

    if (sourceTasks.length === 0) {
      return { createdTasks: [], skipped: 0, existingNonSkipped: [] };
    }

    const existingTargetTasks = await tx.task.findMany({
      where: { userId, date: { in: uniqueTargets } },
      include: TASK_WITH_CATEGORY_INCLUDE,
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
    });

    const seenByDate = new Map();
    for (const targetDate of uniqueTargets) {
      seenByDate.set(targetDate, new Set());
    }
    for (const task of existingTargetTasks) {
      seenByDate.get(task.date).add(taskDuplicateKey(task));
    }

    const createdTasks = [];
    let skipped = 0;

    for (const targetDate of uniqueTargets) {
      const seenKeys = seenByDate.get(targetDate);
      for (const source of sourceTasks) {
        const key = taskDuplicateKey(source);
        if (seenKeys.has(key)) {
          skipped += 1;
          continue;
        }
        seenKeys.add(key);

        const created = await tx.task.create({
          data: {
            userId,
            categoryId: source.categoryId,
            title: source.title,
            notes: source.notes,
            date: targetDate,
            startTime: source.startTime,
            endTime: source.endTime,
            status: "PENDING",
            recurrenceId: null,
            remindBeforeMin: source.remindBeforeMin,
            reminderSentAt: null,
          },
          include: TASK_WITH_CATEGORY_INCLUDE,
        });
        createdTasks.push(created);
      }
    }

    const existingNonSkipped = existingTargetTasks.filter(
      (t) => t.status !== "SKIPPED"
    );

    return { createdTasks, skipped, existingNonSkipped };
  }, { maxWait: 10000, timeout: 30000 });

  const conflicts = collectConflicts(
    result.createdTasks,
    result.existingNonSkipped
  );

  return {
    copied: result.createdTasks.length,
    skipped: result.skipped,
    conflicts,
  };
}

/**
 * Resolves selected own PENDING tasks by moving them to today/tomorrow
 * (skipping exact duplicates) or marking them SKIPPED.
 */
async function resolveUnfinished(userId, { taskIds, action }, options = {}) {
  const today =
    options.today || getTodayInUserTimezone(options.userTimezone || "UTC");
  const uniqueIds = Array.from(new Set(taskIds));

  const tasks = await prisma.task.findMany({
    where: {
      id: { in: uniqueIds },
      userId,
      status: "PENDING",
    },
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
  });

  if (tasks.length === 0) {
    return { updated: 0, skipped: 0, conflicts: [] };
  }

  if (action === "skip") {
    const res = await prisma.task.updateMany({
      where: { id: { in: tasks.map((t) => t.id) } },
      data: { status: "SKIPPED" },
    });
    return { updated: res.count, skipped: 0, conflicts: [] };
  }

  const targetDate =
    action === "moveToToday" ? today : addDaysToDateStr(today, 1);

  const result = await prisma.$transaction(async (tx) => {
    const existingTargetTasks = await tx.task.findMany({
      where: { userId, date: targetDate },
      include: TASK_WITH_CATEGORY_INCLUDE,
    });

    const seenKeys = new Set(existingTargetTasks.map(taskDuplicateKey));
    const idsToMove = [];
    let skipped = 0;

    for (const task of tasks) {
      if (task.date === targetDate) {
        skipped += 1;
        continue;
      }
      const key = taskDuplicateKey(task);
      if (seenKeys.has(key)) {
        skipped += 1;
        continue;
      }
      seenKeys.add(key);
      idsToMove.push(task.id);
    }

    if (idsToMove.length === 0) {
      return { movedTasks: [], skipped, existingNonSkipped: [] };
    }

    await tx.task.updateMany({
      where: { id: { in: idsToMove } },
      data: {
        date: targetDate,
        reminderSentAt: null,
      },
    });

    const movedTasks = await tx.task.findMany({
      where: { id: { in: idsToMove } },
      include: TASK_WITH_CATEGORY_INCLUDE,
      orderBy: { startTime: "asc" },
    });

    const existingNonSkipped = existingTargetTasks.filter(
      (t) => t.status !== "SKIPPED"
    );

    return { movedTasks, skipped, existingNonSkipped };
  });

  const conflicts = collectConflicts(
    result.movedTasks,
    result.existingNonSkipped
  );

  return {
    updated: result.movedTasks.length,
    skipped: result.skipped,
    conflicts,
  };
}

module.exports = {
  findFreeSlots,
  getSuggestedSlots,
  getOverview,
  repeatDay,
  resolveUnfinished,
};
