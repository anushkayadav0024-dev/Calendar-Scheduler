const prisma = require("../utils/prisma");
const AppError = require("../utils/appError");
const { timeToMinutes } = require("./conflict.service");
const {
  TASK_WITH_CATEGORY_INCLUDE,
  findConflicts,
  timesOverlap,
} = require("./conflict.service");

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

async function listTasks(userId, { from, to }) {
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

async function createTask(userId, data) {
  await assertOwnedCategory(userId, data.categoryId);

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
      remindBeforeMin: data.remindBeforeMin,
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

async function updateTask(userId, taskId, data) {
  const existing = await findOwnedTask(userId, taskId);

  if (data.categoryId !== undefined && data.categoryId !== null) {
    await assertOwnedCategory(userId, data.categoryId);
  }

  const nextStart = data.startTime ?? existing.startTime;
  const nextEnd = data.endTime ?? existing.endTime;

  if (timeToMinutes(nextEnd) <= timeToMinutes(nextStart)) {
    throw new AppError(400, "Validation failed", [
      { field: "endTime", message: "endTime must be after startTime" },
    ]);
  }

  const timeOrDateChanged =
    (data.date !== undefined && data.date !== existing.date) ||
    (data.startTime !== undefined && data.startTime !== existing.startTime) ||
    (data.endTime !== undefined && data.endTime !== existing.endTime);

  const task = await prisma.task.update({
    where: { id: existing.id },
    data: {
      ...data,
      // Reset reminder flag if the task is rescheduled to a new date/time
      ...(timeOrDateChanged ? { reminderSentAt: null } : {}),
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
  await prisma.task.delete({ where: { id: existing.id } });
}

async function moveTask(userId, taskId, { date, startTime, endTime }) {
  const existing = await findOwnedTask(userId, taskId);

  const nextStart = startTime ?? existing.startTime;
  const nextEnd = endTime ?? existing.endTime;

  if (timeToMinutes(nextEnd) <= timeToMinutes(nextStart)) {
    throw new AppError(400, "Validation failed", [
      { field: "endTime", message: "endTime must be after startTime" },
    ]);
  }

  const task = await prisma.task.update({
    where: { id: existing.id },
    data: {
      date,
      startTime: nextStart,
      endTime: nextEnd,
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

async function moveUnfinishedTasks(userId, { fromDate, toDate }) {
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
      return { movedTasks: [], existingTargetTasks: [] };
    }

    const existingTargetTasks = await tx.task.findMany({
      where: {
        userId,
        date: toDate,
        status: { not: "SKIPPED" },
      },
      include: TASK_WITH_CATEGORY_INCLUDE,
      orderBy: { startTime: "asc" },
    });

    const movedIds = pendingTasks.map((t) => t.id);

    await tx.task.updateMany({
      where: { id: { in: movedIds } },
      data: {
        date: toDate,
        reminderSentAt: null,
      },
    });

    const movedTasks = await tx.task.findMany({
      where: { id: { in: movedIds } },
      include: TASK_WITH_CATEGORY_INCLUDE,
      orderBy: { startTime: "asc" },
    });

    return { movedTasks, existingTargetTasks };
  });

  // Collect any existing tasks on toDate that overlap with the moved tasks
  const conflictMap = new Map();
  for (const moved of result.movedTasks) {
    for (const target of result.existingTargetTasks) {
      if (
        timesOverlap(
          moved.startTime,
          moved.endTime,
          target.startTime,
          target.endTime
        )
      ) {
        conflictMap.set(target.id, target);
      }
    }
  }

  return {
    movedTasks: result.movedTasks,
    conflicts: Array.from(conflictMap.values()),
  };
}

async function copyDayTasks(userId, { fromDate, toDate }) {
  return prisma.$transaction(async (tx) => {
    const sourceTasks = await tx.task.findMany({
      where: {
        userId,
        date: fromDate,
      },
      orderBy: { startTime: "asc" },
    });

    if (sourceTasks.length === 0) {
      return [];
    }

    const createdTasks = [];
    for (const source of sourceTasks) {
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

    return createdTasks;
  });
}

module.exports = {
  listTasks,
  createTask,
  updateTask,
  deleteTask,
  moveTask,
  moveUnfinishedTasks,
  copyDayTasks,
};
