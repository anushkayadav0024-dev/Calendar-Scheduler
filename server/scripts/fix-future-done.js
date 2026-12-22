/**
 * One-time cleanup script: resets tasks marked DONE on a future date
 * (after "today" in the owner's timezone) back to PENDING.
 *
 * Usage:
 *   node scripts/fix-future-done.js          (dry run — shows what would change)
 *   node scripts/fix-future-done.js --apply  (actually updates those tasks)
 */
require("dotenv").config();
const { DateTime } = require("luxon");
const prisma = require("../src/utils/prisma");

const shouldApply = process.argv.includes("--apply");

async function main() {
  const doneTasks = await prisma.task.findMany({
    where: { status: "DONE" },
    include: {
      user: {
        select: { id: true, email: true, username: true, timezone: true },
      },
    },
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
  });

  const futureDone = doneTasks.filter((task) => {
    const todayInUserTz = DateTime.now()
      .setZone(task.user.timezone || "UTC")
      .toISODate();
    return task.date > todayInUserTz;
  });

  if (futureDone.length === 0) {
    console.log("No future DONE tasks found. Nothing to update.");
    return;
  }

  console.log(
    `Found ${futureDone.length} task(s) marked DONE on a future date:`
  );
  for (const t of futureDone) {
    const today = DateTime.now()
      .setZone(t.user.timezone || "UTC")
      .toISODate();
    console.log(
      `  - [${t.id}] ${t.user.email} (tz: ${t.user.timezone}, today: ${today}) | ${t.date} ${t.startTime}-${t.endTime} | "${t.title}"`
    );
  }

  if (!shouldApply) {
    console.log(
      "\nDRY RUN ONLY — no changes were made. Re-run with --apply after confirmation."
    );
    return;
  }

  const result = await prisma.task.updateMany({
    where: { id: { in: futureDone.map((t) => t.id) } },
    data: { status: "PENDING" },
  });

  console.log(`\nUpdated ${result.count} task(s) back to PENDING.`);
}

main()
  .catch((err) => {
    console.error("Script failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
