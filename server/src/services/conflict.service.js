const prisma = require("../utils/prisma");

const TASK_WITH_CATEGORY_INCLUDE = {
  category: {
    select: {
      id: true,
      name: true,
      color: true,
    },
  },
  recurrence: {
    select: {
      id: true,
      daysOfWeek: true,
      startDate: true,
      endDate: true,
    },
  },
};

function timeToMinutes(timeStr) {
  const [hours, minutes] = timeStr.split(":").map(Number);
  return hours * 60 + minutes;
}

/**
 * Returns true if two "HH:mm" time ranges overlap.
 * Touching boundaries (e.g. 10:00-11:00 and 11:00-12:00) do NOT overlap.
 */
function timesOverlap(startA, endA, startB, endB) {
  const aStart = timeToMinutes(startA);
  const aEnd = timeToMinutes(endA);
  const bStart = timeToMinutes(startB);
  const bEnd = timeToMinutes(endB);

  return aStart < bEnd && bStart < aEnd;
}

/**
 * Finds the user's existing non-SKIPPED tasks on `date` that overlap
 * [startTime, endTime]. Optionally excludes `excludeTaskId` (used when
 * editing or moving a task so it doesn't conflict with itself).
 */
async function findConflicts({
  userId,
  date,
  startTime,
  endTime,
  excludeTaskId,
}) {
  const where = {
    userId,
    date,
    status: { not: "SKIPPED" },
  };

  if (excludeTaskId) {
    where.id = { not: excludeTaskId };
  }

  const sameDayTasks = await prisma.task.findMany({
    where,
    include: TASK_WITH_CATEGORY_INCLUDE,
    orderBy: { startTime: "asc" },
  });

  return sameDayTasks.filter((task) =>
    timesOverlap(startTime, endTime, task.startTime, task.endTime)
  );
}

module.exports = {
  TASK_WITH_CATEGORY_INCLUDE,
  timeToMinutes,
  timesOverlap,
  findConflicts,
};
