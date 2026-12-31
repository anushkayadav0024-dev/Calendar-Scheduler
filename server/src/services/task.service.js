const { DateTime } = require("luxon");
const prisma = require("../utils/prisma");
const AppError = require("../utils/appError");
const {
  TASK_WITH_CATEGORY_INCLUDE,
  timeToMinutes,
  findConflicts,
  timesOverlap,
} = require("./conflict.service");
const { ensureHorizon } = require("./recurrence.service");
const {
  FUTURE_DONE_MESSAGE,
  resolveNowInZone,
  checkCanMarkDone,
} = require("../utils/dateTime");

const PAST_DATE_MESSAGE = "You can't schedule tasks on past days.";

function resolveEffectiveNow(options, timezone) {
  if (options.now) {
    return resolveNowInZone(options.now, timezone);
  }
  if (options.today) {
    return DateTime.fromISO(`${options.today}T23:59`, {
      zone: timezone || "UTC",
    });
  }
  return resolveNowInZone(undefined, timezone);
}

function getTodayInUserTimezone(timezone) {
  return DateTime.now()
    .setZone(timezone || "UTC")
    .toISODate();
}

async function resolveUserTimezone(userId, providedTimezone) {
  if (providedTimezone) return providedTimezone;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { timezone: true },
  });
  return user?.timezone || "UTC";
}

function taskDuplicateKey(task) {
  return [task.title.trim(), task.startTime, task.endTime].join("||");
}

async function findOwnedTask(userId, taskId) {
  const task = await prisma.task.findFirst({
    where: {
      id: taskId,
      userId,
    },
    include: TASK_WITH_CATEGORY_INCLUDE,
  });

  if (!task) {
    throw new AppError(404, "Task not found");
  }

  return task;
}

// Verify an optional categoryId actually belongs to the requesting user
async function assertOwnedCategory(userId, categoryId) {
  if (!categoryId) return;

  const category = await prisma.category.findFirst({
    where: { id: categoryId, userId },
  });

  if (!category) {
    throw new AppError(404, "Category not found");
  }
}

async function listTasks(userId, { from, to }, options = {}) {
  try {
    await ensureHorizon(userId, {
      userTimezone: options.userTimezone,
      untilDate: to,
    });
  } catch (err) {
    console.error("ensureHorizon failed in listTasks:", err);
  }

  return prisma.task.findMany({
    where: {
      userId,
      date: {
        gte: from,
        lte: to,
      },
    },
    include: TASK_WITH_CATEGORY_INCLUDE,
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
  });
}

async function createTask(userId, data, options = {}) {
  await assertOwnedCategory(userId, data.categoryId);

  const userDefaults = await prisma.user.findUnique({
    where: { id: userId },
    select: { timezone: true, defaultRemindBeforeMin: true },
  });
  const timezone = options.userTimezone || userDefaults?.timezone || "UTC";
  const now = resolveEffectiveNow(options, timezone);
  const today = options.today || now.toISODate();

  if (data.date < today) {
    throw new AppError(400, PAST_DATE_MESSAGE);
  }

  if (data.status === "DONE") {
    const doneCheck = checkCanMarkDone(
      { date: data.date, startTime: data.startTime },
      now,
      timezone
    );
    if (!doneCheck.allowed) {
      throw new AppError(400, doneCheck.reason);
    }
  }

  const remindBeforeMin =
    data.remindBeforeMin !== undefined
      ? data.remindBeforeMin
      : userDefaults?.defaultRemindBeforeMin ?? 10;

  const task = await prisma.task.create({
    data: {
      userId,
      categoryId: data.categoryId ?? null,
      title: data.title,
      notes: data.notes ?? null,
      date: data.date,
      startTime: data.startTime,
      endTime: data.endTime,
      status: data.status,
      recurrenceId: data.recurrenceId ?? null,
      remindBeforeMin,
    },
    include: TASK_WITH_CATEGORY_INCLUDE,
  });

  // Never block on conflicts — warn the UI with the overlapping tasks
  const conflicts =
    task.status === "SKIPPED"
      ? []
      : await findConflicts({
          userId,
          date: task.date,
          startTime: task.startTime,
          endTime: task.endTime,
          excludeTaskId: task.id,
        });

  return { task, conflicts };
}

async function updateTask(userId, taskId, data, options = {}) {
  const existing = await findOwnedTask(userId, taskId);

  if (data.categoryId !== undefined && data.categoryId !== null) {
    await assertOwnedCategory(userId, data.categoryId);
  }

  const nextDate = data.date ?? existing.date;
  const nextStart = data.startTime ?? existing.startTime;
  const nextEnd = data.endTime ?? existing.endTime;

  if (timeToMinutes(nextEnd) <= timeToMinutes(nextStart)) {
    throw new AppError(400, "Validation failed", [
      { field: "endTime", message: "endTime must be after startTime" },
    ]);
  }

  const timezone = await resolveUserTimezone(userId, options.userTimezone);
  const now = resolveEffectiveNow(options, timezone);
  const today = options.today || now.toISODate();

  // Reject changing a task's date to a past day (status updates on existing past tasks stay allowed)
  if (data.date !== undefined && data.date !== existing.date && data.date < today) {
    throw new AppError(400, PAST_DATE_MESSAGE);
  }

  const doneCheck = checkCanMarkDone(
    { date: nextDate, startTime: nextStart },
    now,
    timezone
  );

  // Reject explicitly setting DONE before the task's start moment (changing to PENDING/SKIPPED is always allowed)
  if (data.status === "DONE" && !doneCheck.allowed) {
    throw new AppError(400, doneCheck.reason);
  }

  // If a DONE task's date or startTime changes so its start is now in the future,
  // automatically reset its status to PENDING.
  const shouldResetToPending =
    existing.status === "DONE" &&
    !doneCheck.allowed &&
    data.status === undefined;

  const timeOrDateChanged =
    (data.date !== undefined && data.date !== existing.date) ||
    (data.startTime !== undefined && data.startTime !== existing.startTime) ||
    (data.endTime !== undefined && data.endTime !== existing.endTime);

  const reminderConfigChanged =
    timeOrDateChanged ||
    (data.remindBeforeMin !== undefined &&
      data.remindBeforeMin !== existing.remindBeforeMin);

  const task = await prisma.task.update({
    where: { id: existing.id },
    data: {
      ...data,
      ...(shouldResetToPending ? { status: "PENDING" } : {}),
      // Reset reminder flag when date, start/end time, or remindBeforeMin changes
      ...(reminderConfigChanged ? { reminderSentAt: null } : {}),
    },
    include: TASK_WITH_CATEGORY_INCLUDE,
  });

  const conflicts =
    timeOrDateChanged && task.status !== "SKIPPED"
      ? await findConflicts({
          userId,
          date: task.date,
          startTime: task.startTime,
          endTime: task.endTime,
          excludeTaskId: task.id,
        })
      : [];

  return { task, conflicts };
}

async function deleteTask(userId, taskId) {
  const existing = await findOwnedTask(userId, taskId);

  // Deleting ONE recurring occurrence marks it SKIPPED so ensureHorizon won't recreate it
  if (existing.recurrenceId) {
    const task = await prisma.task.update({
      where: { id: existing.id },
      data: { status: "SKIPPED" },
      include: TASK_WITH_CATEGORY_INCLUDE,
    });
    return { skipped: true, task };
  }

  await prisma.task.delete({ where: { id: existing.id } });
  return { skipped: false };
}

async function moveTask(
  userId,
  taskId,
  { date, startTime, endTime },
  options = {}
) {
  const existing = await findOwnedTask(userId, taskId);

  const nextStart = startTime ?? existing.startTime;
  const nextEnd = endTime ?? existing.endTime;

  if (timeToMinutes(nextEnd) <= timeToMinutes(nextStart)) {
    throw new AppError(400, "Validation failed", [
      { field: "endTime", message: "endTime must be after startTime" },
    ]);
  }

  const timezone = await resolveUserTimezone(userId, options.userTimezone);
  const now = resolveEffectiveNow(options, timezone);
  const today = options.today || now.toISODate();

  if (date < today) {
    throw new AppError(400, PAST_DATE_MESSAGE);
  }

  // Moving a DONE task so its start moment is now in the future resets its status to PENDING
  const doneCheck = checkCanMarkDone(
    { date, startTime: nextStart },
    now,
    timezone
  );
  const nextStatus =
    existing.status === "DONE" && !doneCheck.allowed
      ? "PENDING"
      : existing.status;

  const task = await prisma.task.update({
    where: { id: existing.id },
    data: {
      date,
      startTime: nextStart,
      endTime: nextEnd,
      status: nextStatus,
      reminderSentAt: null,
    },
    include: TASK_WITH_CATEGORY_INCLUDE,
  });

  const conflicts =
    task.status === "SKIPPED"
      ? []
      : await findConflicts({
          userId,
          date: task.date,
          startTime: task.startTime,
          endTime: task.endTime,
          excludeTaskId: task.id,
        });

  return { task, conflicts };
}

function collectConflicts(sourceTasks, targetTasks) {
  const conflictMap = new Map();
  for (const src of sourceTasks) {
    for (const target of targetTasks) {
      if (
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

async function moveUnfinishedTasks(userId, { fromDate, toDate }, options = {}) {
  const timezone = await resolveUserTimezone(userId, options.userTimezone);
  const today = options.today || getTodayInUserTimezone(timezone);

  if (toDate < today) {
    throw new AppError(400, PAST_DATE_MESSAGE);
  }

  const result = await prisma.$transaction(async (tx) => {
    const pendingTasks = await tx.task.findMany({
      where: {
        userId,
        date: fromDate,
        status: "PENDING",
      },
      orderBy: { startTime: "asc" },
    });

    if (pendingTasks.length === 0) {
      return { movedTasks: [], skipped: 0, existingNonSkipped: [] };
    }

    // Load ALL tasks on toDate so exact duplicates (any status) are skipped
    const existingTargetTasks = await tx.task.findMany({
      where: {
        userId,
        date: toDate,
      },
      include: TASK_WITH_CATEGORY_INCLUDE,
      orderBy: { startTime: "asc" },
    });

    const seenKeys = new Set(existingTargetTasks.map(taskDuplicateKey));
    const idsToMove = [];
    let skipped = 0;

    for (const pending of pendingTasks) {
      const key = taskDuplicateKey(pending);
      if (seenKeys.has(key)) {
        skipped += 1;
        continue;
      }
      seenKeys.add(key);
      idsToMove.push(pending.id);
    }

    if (idsToMove.length === 0) {
      return { movedTasks: [], skipped, existingNonSkipped: [] };
    }

    // Update date in place — always MOVES, never creates a duplicate copy
    await tx.task.updateMany({
      where: { id: { in: idsToMove } },
      data: {
        date: toDate,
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
    movedTasks: result.movedTasks,
    moved: result.movedTasks.length,
    skipped: result.skipped,
    conflicts,
  };
}

async function copyDayTasks(userId, { fromDate, toDate }, options = {}) {
  const timezone = await resolveUserTimezone(userId, options.userTimezone);
  const today = options.today || getTodayInUserTimezone(timezone);

  if (toDate < today) {
    throw new AppError(400, PAST_DATE_MESSAGE);
  }

  const result = await prisma.$transaction(async (tx) => {
    const sourceTasks = await tx.task.findMany({
      where: {
        userId,
        date: fromDate,
      },
      orderBy: { startTime: "asc" },
    });

    if (sourceTasks.length === 0) {
      return { createdTasks: [], skipped: 0, existingNonSkipped: [] };
    }

    // Load ALL existing tasks on toDate so exact duplicates are never created
    const existingTargetTasks = await tx.task.findMany({
      where: {
        userId,
        date: toDate,
      },
      include: TASK_WITH_CATEGORY_INCLUDE,
      orderBy: { startTime: "asc" },
    });

    const seenKeys = new Set(existingTargetTasks.map(taskDuplicateKey));
    const createdTasks = [];
    let skipped = 0;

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
          date: toDate,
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

    const existingNonSkipped = existingTargetTasks.filter(
      (t) => t.status !== "SKIPPED"
    );

    return { createdTasks, skipped, existingNonSkipped };
  });

  const conflicts = collectConflicts(
    result.createdTasks,
    result.existingNonSkipped
  );

  return {
    tasks: result.createdTasks,
    copied: result.createdTasks.length,
    skipped: result.skipped,
    conflicts,
  };
}

module.exports = {
  FUTURE_DONE_MESSAGE,
  PAST_DATE_MESSAGE,
  getTodayInUserTimezone,
  listTasks,
  createTask,
  updateTask,
  deleteTask,
  moveTask,
  moveUnfinishedTasks,
  copyDayTasks,
};
