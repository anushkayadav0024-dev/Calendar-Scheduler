const { DateTime } = require("luxon");
const prisma = require("../utils/prisma");
const AppError = require("../utils/appError");
const {
  TASK_WITH_CATEGORY_INCLUDE,
  timeToMinutes,
  timesOverlap,
} = require("./conflict.service");

const HORIZON_DAYS = 28;
const PAST_DATE_MESSAGE = "You can't schedule tasks on past days.";

const RECURRENCE_WITH_CATEGORY_INCLUDE = {
  category: {
    select: {
      id: true,
      name: true,
      color: true,
    },
  },
};

function getTodayInUserTimezone(timezone) {
  return DateTime.now()
    .setZone(timezone || "UTC")
    .toISODate();
}

function addDaysToDateStr(dateStr, days) {
  return DateTime.fromISO(dateStr, { zone: "utc" })
    .plus({ days })
    .toISODate();
}

function parseDaysOfWeek(daysOfWeek) {
  const source = Array.isArray(daysOfWeek)
    ? daysOfWeek
    : String(daysOfWeek || "")
        .split(",")
        .map((s) => Number(s.trim()));

  return Array.from(
    new Set(source.filter((n) => Number.isInteger(n) && n >= 1 && n <= 7))
  ).sort((a, b) => a - b);
}

function formatDaysOfWeek(days) {
  return parseDaysOfWeek(days).join(",");
}

/**
 * Pure occurrence generator (no DB access).
 * Returns "YYYY-MM-DD" strings between [fromDate, toDate] inclusive that satisfy
 * the recurrence's daysOfWeek (ISO 1=Mon..7=Sun), startDate, and optional endDate.
 */
function generateOccurrences(recurrence, fromDate, toDate) {
  if (!recurrence || !fromDate || !toDate) return [];

  const allowedDays = new Set(parseDaysOfWeek(recurrence.daysOfWeek));
  if (allowedDays.size === 0) return [];

  const effectiveStart =
    recurrence.startDate && recurrence.startDate > fromDate
      ? recurrence.startDate
      : fromDate;
  const effectiveEnd =
    recurrence.endDate && recurrence.endDate < toDate
      ? recurrence.endDate
      : toDate;

  if (effectiveEnd < effectiveStart) return [];

  const dates = [];
  let cursor = DateTime.fromISO(effectiveStart, { zone: "utc" });
  const end = DateTime.fromISO(effectiveEnd, { zone: "utc" });

  while (cursor <= end) {
    // Luxon weekday is already ISO: 1 = Monday ... 7 = Sunday
    if (allowedDays.has(cursor.weekday)) {
      dates.push(cursor.toISODate());
    }
    cursor = cursor.plus({ days: 1 });
  }

  return dates;
}

async function resolveUserTimezone(userId, providedTimezone) {
  if (providedTimezone) return providedTimezone;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { timezone: true },
  });
  return user?.timezone || "UTC";
}

/**
 * Idempotently generates missing Task rows for all of a user's recurrences
 * from today (in user's timezone) through today + 28 days.
 * Existing tasks (including DONE and SKIPPED) are never overwritten or recreated.
 */
async function ensureHorizon(userId, options = {}) {
  const timezone = await resolveUserTimezone(userId, options.userTimezone);
  const today = options.today || getTodayInUserTimezone(timezone);

  if (
    data.startDate !== undefined &&
    data.startDate !== existing.startDate &&
    data.startDate < today
  ) {
    throw new AppError(400, PAST_DATE_MESSAGE);
  }
  const horizonEnd = addDaysToDateStr(today, HORIZON_DAYS);
  const rangeEnd =
    options.untilDate && options.untilDate > horizonEnd
      ? options.untilDate
      : horizonEnd;

  const recurrences = await prisma.recurrence.findMany({
    where: {
      userId,
      OR: [{ endDate: null }, { endDate: { gte: today } }],
    },
  });

  if (recurrences.length === 0) {
    return { createdCount: 0, createdIds: [] };
  }

  const recurrenceIds = recurrences.map((r) => r.id);
  const existingTasks = await prisma.task.findMany({
    where: {
      recurrenceId: { in: recurrenceIds },
      date: { gte: today, lte: rangeEnd },
    },
    select: { recurrenceId: true, date: true },
  });

  const existingKeys = new Set(
    existingTasks.map((t) => `${t.recurrenceId}||${t.date}`)
  );

  const toCreate = [];
  for (const recurrence of recurrences) {
    const dates = generateOccurrences(recurrence, today, rangeEnd);
    for (const date of dates) {
      const key = `${recurrence.id}||${date}`;
      if (existingKeys.has(key)) continue;
      existingKeys.add(key);
      toCreate.push({
        userId,
        categoryId: recurrence.categoryId,
        title: recurrence.title,
        notes: recurrence.notes,
        date,
        startTime: recurrence.startTime,
        endTime: recurrence.endTime,
        status: "PENDING",
        recurrenceId: recurrence.id,
        remindBeforeMin: recurrence.remindBeforeMin,
      });
    }
  }

  if (toCreate.length === 0) {
    return { createdCount: 0, createdIds: [] };
  }

  // Insert individually inside a transaction so SQLite unique-constraint races stay safe
  const createdIds = await prisma.$transaction(async (tx) => {
    const ids = [];
    for (const data of toCreate) {
      try {
        const created = await tx.task.create({
          data,
          select: { id: true },
        });
        ids.push(created.id);
      } catch (err) {
        if (err.code !== "P2002") throw err;
      }
    }
    return ids;
  });

  return { createdCount: createdIds.length, createdIds };
}

async function countConflictsForTasks(userId, taskIds) {
  if (!taskIds || taskIds.length === 0) return 0;

  const generated = await prisma.task.findMany({
    where: { id: { in: taskIds } },
    select: { id: true, date: true, startTime: true, endTime: true },
  });
  const dates = Array.from(new Set(generated.map((t) => t.date)));
  const sameDayTasks = await prisma.task.findMany({
    where: {
      userId,
      date: { in: dates },
      status: { not: "SKIPPED" },
    },
    select: { id: true, date: true, startTime: true, endTime: true },
  });

  const byDate = new Map();
  for (const t of sameDayTasks) {
    if (!byDate.has(t.date)) byDate.set(t.date, []);
    byDate.get(t.date).push(t);
  }

  let conflictsCount = 0;
  for (const task of generated) {
    const peers = byDate.get(task.date) || [];
    const hasConflict = peers.some(
      (peer) =>
        peer.id !== task.id &&
        timesOverlap(task.startTime, task.endTime, peer.startTime, peer.endTime)
    );
    if (hasConflict) conflictsCount += 1;
  }

  return conflictsCount;
}

async function assertOwnedCategory(userId, categoryId) {
  if (!categoryId) return;
  const category = await prisma.category.findFirst({
    where: { id: categoryId, userId },
  });
  if (!category) {
    throw new AppError(404, "Category not found");
  }
}

async function findOwnedRecurrence(userId, recurrenceId) {
  const recurrence = await prisma.recurrence.findFirst({
    where: { id: recurrenceId, userId },
    include: RECURRENCE_WITH_CATEGORY_INCLUDE,
  });
  if (!recurrence) {
    throw new AppError(404, "Recurrence not found");
  }
  return recurrence;
}

async function listRecurrences(userId) {
  return prisma.recurrence.findMany({
    where: { userId },
    include: RECURRENCE_WITH_CATEGORY_INCLUDE,
    orderBy: [{ startDate: "asc" }, { startTime: "asc" }],
  });
}

async function createRecurrence(userId, data, options = {}) {
  await assertOwnedCategory(userId, data.categoryId);

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { timezone: true, defaultRemindBeforeMin: true },
  });
  const timezone = options.userTimezone || user?.timezone || "UTC";
  const today = options.today || getTodayInUserTimezone(timezone);

  if (data.startDate < today) {
    throw new AppError(400, PAST_DATE_MESSAGE);
  }

  const defaultRemind = user?.defaultRemindBeforeMin ?? 10;

  const recurrence = await prisma.recurrence.create({
    data: {
      userId,
      title: data.title,
      notes: data.notes ?? null,
      categoryId: data.categoryId ?? null,
      startTime: data.startTime,
      endTime: data.endTime,
      daysOfWeek: formatDaysOfWeek(data.daysOfWeek),
      startDate: data.startDate,
      endDate: data.endDate ?? null,
      remindBeforeMin:
        data.remindBeforeMin !== undefined
          ? data.remindBeforeMin
          : defaultRemind,
    },
    include: RECURRENCE_WITH_CATEGORY_INCLUDE,
  });

  const { createdCount, createdIds } = await ensureHorizon(userId, options);
  const conflictsCount = await countConflictsForTasks(userId, createdIds);

  return {
    recurrence,
    generatedCount: createdCount,
    conflictsCount,
  };
}

async function updateRecurrence(userId, recurrenceId, data, options = {}) {
  const existing = await findOwnedRecurrence(userId, recurrenceId);

  if (data.categoryId !== undefined && data.categoryId !== null) {
    await assertOwnedCategory(userId, data.categoryId);
  }

  const nextStartTime = data.startTime ?? existing.startTime;
  const nextEndTime = data.endTime ?? existing.endTime;
  if (timeToMinutes(nextEndTime) <= timeToMinutes(nextStartTime)) {
    throw new AppError(400, "Validation failed", [
      { field: "endTime", message: "endTime must be after startTime" },
    ]);
  }

  const nextStartDate = data.startDate ?? existing.startDate;
  const nextEndDate =
    data.endDate !== undefined ? data.endDate : existing.endDate;
  if (nextEndDate && nextEndDate < nextStartDate) {
    throw new AppError(400, "Validation failed", [
      { field: "endDate", message: "endDate cannot be before startDate" },
    ]);
  }

  const nextDaysStr =
    data.daysOfWeek !== undefined
      ? formatDaysOfWeek(data.daysOfWeek)
      : existing.daysOfWeek;

  const timezone = await resolveUserTimezone(userId, options.userTimezone);
  const today = options.today || getTodayInUserTimezone(timezone);

  if (
    data.startDate !== undefined &&
    data.startDate !== existing.startDate &&
    data.startDate < today
  ) {
    throw new AppError(400, PAST_DATE_MESSAGE);
  }

  const recurrence = await prisma.$transaction(async (tx) => {
    const updated = await tx.recurrence.update({
      where: { id: existing.id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
        ...(data.categoryId !== undefined ? { categoryId: data.categoryId } : {}),
        startTime: nextStartTime,
        endTime: nextEndTime,
        daysOfWeek: nextDaysStr,
        startDate: nextStartDate,
        endDate: nextEndDate,
        ...(data.remindBeforeMin !== undefined
          ? { remindBeforeMin: data.remindBeforeMin }
          : {}),
      },
      include: RECURRENCE_WITH_CATEGORY_INCLUDE,
    });

    // Update only today's and future PENDING occurrences; never touch DONE or past tasks
    const validDays = new Set(parseDaysOfWeek(nextDaysStr));
    const futurePending = await tx.task.findMany({
      where: {
        userId,
        recurrenceId: existing.id,
        date: { gte: today },
        status: "PENDING",
      },
      select: { id: true, date: true },
    });

    const idsToDelete = [];
    const idsToUpdate = [];

    for (const task of futurePending) {
      const weekday = DateTime.fromISO(task.date, { zone: "utc" }).weekday;
      const inBounds =
        task.date >= nextStartDate &&
        (!nextEndDate || task.date <= nextEndDate) &&
        validDays.has(weekday);
      if (inBounds) {
        idsToUpdate.push(task.id);
      } else {
        idsToDelete.push(task.id);
      }
    }

    if (idsToDelete.length > 0) {
      await tx.task.deleteMany({ where: { id: { in: idsToDelete } } });
    }

    if (idsToUpdate.length > 0) {
      await tx.task.updateMany({
        where: { id: { in: idsToUpdate } },
        data: {
          title: updated.title,
          notes: updated.notes,
          categoryId: updated.categoryId,
          startTime: updated.startTime,
          endTime: updated.endTime,
          remindBeforeMin: updated.remindBeforeMin,
          reminderSentAt: null,
        },
      });
    }

    return updated;
  });

  const { createdCount, createdIds } = await ensureHorizon(userId, options);
  const updatedFutureTasks = await prisma.task.findMany({
    where: {
      userId,
      recurrenceId: existing.id,
      date: { gte: today },
      status: "PENDING",
    },
    select: { id: true },
  });
  const conflictsCount = await countConflictsForTasks(
    userId,
    updatedFutureTasks.map((t) => t.id)
  );

  return {
    recurrence,
    generatedCount: createdCount,
    createdIds,
    conflictsCount,
  };
}

async function deleteRecurrence(userId, recurrenceId, options = {}) {
  const existing = await findOwnedRecurrence(userId, recurrenceId);
  const timezone = await resolveUserTimezone(userId, options.userTimezone);
  const today = options.today || getTodayInUserTimezone(timezone);

  if (
    data.startDate !== undefined &&
    data.startDate !== existing.startDate &&
    data.startDate < today
  ) {
    throw new AppError(400, PAST_DATE_MESSAGE);
  }
  const yesterday = addDaysToDateStr(today, -1);

  await prisma.$transaction(async (tx) => {
    // Delete future PENDING occurrences (today and onward? Prompt: "deletes future PENDING occurrences, keeps past and DONE ones, and sets endDate to yesterday")
    await tx.task.deleteMany({
      where: {
        userId,
        recurrenceId: existing.id,
        date: { gte: today },
        status: "PENDING",
      },
    });

    await tx.recurrence.update({
      where: { id: existing.id },
      data: { endDate: yesterday },
    });
  });

  return { endDate: yesterday };
}

module.exports = {
  HORIZON_DAYS,
  RECURRENCE_WITH_CATEGORY_INCLUDE,
  TASK_WITH_CATEGORY_INCLUDE,
  getTodayInUserTimezone,
  addDaysToDateStr,
  parseDaysOfWeek,
  formatDaysOfWeek,
  generateOccurrences,
  ensureHorizon,
  listRecurrences,
  createRecurrence,
  updateRecurrence,
  deleteRecurrence,
};
