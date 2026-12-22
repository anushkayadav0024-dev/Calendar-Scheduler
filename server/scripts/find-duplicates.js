/**
 * One-time read-only inspection script: lists exact duplicate tasks
 * (same userId, date, title, startTime, endTime). Never deletes anything.
 *
 * Usage:
 *   node scripts/find-duplicates.js
 */
require("dotenv").config();
const prisma = require("../src/utils/prisma");

async function main() {
  const tasks = await prisma.task.findMany({
    include: {
      user: {
        select: { id: true, email: true, username: true },
      },
    },
    orderBy: [{ userId: "asc" }, { date: "asc" }, { startTime: "asc" }, { createdAt: "asc" }],
  });

  const groups = new Map();
  for (const task of tasks) {
    const key = [
      task.userId,
      task.date,
      task.title,
      task.startTime,
      task.endTime,
    ].join("||");

    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key).push(task);
  }

  const duplicateGroups = Array.from(groups.values()).filter(
    (list) => list.length > 1
  );

  if (duplicateGroups.length === 0) {
    console.log("No exact duplicate tasks found.");
    return;
  }

  let extraCount = 0;
  console.log(`Found ${duplicateGroups.length} duplicate group(s):\n`);
  for (const group of duplicateGroups) {
    const first = group[0];
    extraCount += group.length - 1;
    console.log(
      `Group (${group.length}x) | ${first.user.email} | ${first.date} ${first.startTime}-${first.endTime} | "${first.title}"`
    );
    for (const task of group) {
      console.log(
        `  - id=${task.id} status=${task.status} createdAt=${task.createdAt.toISOString()}`
      );
    }
    console.log("");
  }

  console.log(
    `Total extra duplicate row(s): ${extraCount}. No tasks were deleted.`
  );
}

main()
  .catch((err) => {
    console.error("Script failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
