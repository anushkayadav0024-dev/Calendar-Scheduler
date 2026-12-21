const prisma = require("../utils/prisma");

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

module.exports = {
  getWeeklyRules,
  replaceWeeklyRules,
};
