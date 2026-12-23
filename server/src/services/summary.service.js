const { DateTime } = require("luxon");
const prisma = require("../utils/prisma");
const { TASK_WITH_CATEGORY_INCLUDE, timeToMinutes } = require("./conflict.service");
const { getTodayInUserTimezone, addDaysToDateStr } = require("./recurrence.service");

function getMondayOfWeek(dateStr) {
  return DateTime.fromISO(dateStr, { zone: "utc" })
    .startOf("week")
    .toISODate();
}

function durationMinutes(task) {
  return Math.max(0, timeToMinutes(task.endTime) - timeToMinutes(task.startTime));
}

function calcPct(done, planned) {
  if (!planned || planned <= 0) return 0;
  return Math.round((done / planned) * 100);
}

/**
 * Pure weekly summary calculator.
 * - SKIPPED tasks are excluded from plannedMinutes and tasksPlanned.
 * - completionPct = round((doneMinutes / plannedMinutes) * 100), or 0 when nothing planned.
 */
function computeWeekSummary(tasks = [], weekStart) {
  const start = getMondayOfWeek(weekStart);
  const weekEnd = addDaysToDateStr(start, 6);

  let plannedMinutes = 0;
  let doneMinutes = 0;
  let tasksPlanned = 0;
  let tasksDone = 0;
  let tasksSkipped = 0;

  const categoryMap = new Map();
  const dayMap = new Map();

  for (let i = 0; i < 7; i += 1) {
    const date = addDaysToDateStr(start, i);
    dayMap.set(date, { date, plannedMinutes: 0, doneMinutes: 0 });
  }

  for (const task of tasks) {
    if (task.date < start || task.date > weekEnd) continue;

    if (task.status === "SKIPPED") {
      tasksSkipped += 1;
      continue;
    }

    const mins = durationMinutes(task);
    plannedMinutes += mins;
    tasksPlanned += 1;

    const isDone = task.status === "DONE";
    if (isDone) {
      doneMinutes += mins;
      tasksDone += 1;
    }

    const dayEntry = dayMap.get(task.date);
    if (dayEntry) {
      dayEntry.plannedMinutes += mins;
      if (isDone) dayEntry.doneMinutes += mins;
    }

    const catKey = task.category?.id || task.categoryId || "__uncategorized__";
    if (!categoryMap.has(catKey)) {
      categoryMap.set(catKey, {
        categoryId: task.category?.id || null,
        name: task.category?.name || "Uncategorized",
        color: task.category?.color || "#94a3b8",
        plannedMinutes: 0,
        doneMinutes: 0,
      });
    }
    const cat = categoryMap.get(catKey);
    cat.plannedMinutes += mins;
    if (isDone) cat.doneMinutes += mins;
  }

  const byCategory = Array.from(categoryMap.values())
    .map((c) => ({
      ...c,
      completionPct: calcPct(c.doneMinutes, c.plannedMinutes),
    }))
    .sort((a, b) => b.plannedMinutes - a.plannedMinutes);

  const byDay = Array.from(dayMap.values());

  let bestDay = null;
  for (const day of byDay) {
    if (day.doneMinutes <= 0) continue;
    if (!bestDay || day.doneMinutes > bestDay.doneMinutes) {
      bestDay = { ...day };
    }
  }

  return {
    weekStart: start,
    weekEnd,
    totals: {
      plannedMinutes,
      doneMinutes,
      completionPct: calcPct(doneMinutes, plannedMinutes),
      tasksPlanned,
      tasksDone,
      tasksSkipped,
    },
    byCategory,
    byDay,
    bestDay,
  };
}

async function getWeekSummary(userId, options = {}) {
  const today =
    options.today || getTodayInUserTimezone(options.userTimezone || "UTC");
  const targetDate = options.date || today;
  const weekStart = getMondayOfWeek(targetDate);
  const weekEnd = addDaysToDateStr(weekStart, 6);
  const prevStart = addDaysToDateStr(weekStart, -7);
  const prevEnd = addDaysToDateStr(weekStart, -1);

  const [currentTasks, previousTasks] = await Promise.all([
    prisma.task.findMany({
      where: { userId, date: { gte: weekStart, lte: weekEnd } },
      include: TASK_WITH_CATEGORY_INCLUDE,
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
    }),
    prisma.task.findMany({
      where: { userId, date: { gte: prevStart, lte: prevEnd } },
      include: TASK_WITH_CATEGORY_INCLUDE,
    }),
  ]);

  const current = computeWeekSummary(currentTasks, weekStart);
  const previous = computeWeekSummary(previousTasks, prevStart);

  return {
    ...current,
    previousWeek: {
      plannedMinutes: previous.totals.plannedMinutes,
      doneMinutes: previous.totals.doneMinutes,
      completionPct: previous.totals.completionPct,
    },
  };
}

module.exports = {
  getMondayOfWeek,
  computeWeekSummary,
  getWeekSummary,
};
