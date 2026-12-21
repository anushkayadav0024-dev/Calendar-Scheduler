const prisma = require("../utils/prisma");
const AppError = require("../utils/appError");
const { getTodayDateString } = require("../utils/availabilitySchemas");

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
  getWeeklyRules,
  replaceWeeklyRules,
  listUpcomingOverrides,
  createOverride,
  deleteOverride,
};
