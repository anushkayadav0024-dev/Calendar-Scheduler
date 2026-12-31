const prisma = require("../utils/prisma");
const {
  generateOccurrences,
  ensureHorizon,
  createRecurrence,
  updateRecurrence,
  deleteRecurrence,
} = require("../services/recurrence.service");
const { deleteTask } = require("../services/task.service");

describe("generateOccurrences (pure)", () => {
  test("returns matching ISO weekdays within startDate, endDate, and requested range", () => {
    // 2027-03-01 is Monday (1), 03-03 Wed (3), 03-05 Fri (5), 03-08 Mon (1)
    const dates = generateOccurrences(
      {
        daysOfWeek: "1,3,5",
        startDate: "2027-03-02", // Tuesday -> skips 03-01
        endDate: "2027-03-07", // Sunday -> skips 03-08
      },
      "2027-03-01",
      "2027-03-10"
    );

    expect(dates).toEqual(["2027-03-03", "2027-03-05"]);
  });

  test("returns empty array when endDate is before fromDate", () => {
    const dates = generateOccurrences(
      { daysOfWeek: "1,2,3", startDate: "2027-01-01", endDate: "2027-02-01" },
      "2027-03-01",
      "2027-03-28"
    );
    expect(dates).toEqual([]);
  });
});

describe("recurrence DB lifecycle (fixed clock)", () => {
  const EMAIL = "recurrence-jest@example.com";
  const FIXED_TODAY = "2027-03-01"; // Monday
  const USER_TZ = "UTC";
  let userId;

  beforeAll(async () => {
    await prisma.user.deleteMany({ where: { email: EMAIL } });
    const user = await prisma.user.create({
      data: {
        name: "Recurrence Tester",
        email: EMAIL,
        passwordHash: "not-a-real-hash",
        username: "recurrence-jest",
        timezone: USER_TZ,
      },
    });
    userId = user.id;
  });

  beforeEach(async () => {
    await prisma.task.deleteMany({ where: { userId } });
    await prisma.recurrence.deleteMany({ where: { userId } });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: EMAIL } });
    await prisma.$disconnect();
  });

  test("ensureHorizon creates missing rows across the 28-day horizon and second call creates none", async () => {
    const recurrence = await prisma.recurrence.create({
      data: {
        userId,
        title: "Morning Review",
        startTime: "08:00",
        endTime: "09:00",
        daysOfWeek: "1,3,5",
        startDate: "2027-02-26", // Friday in the past relative to FIXED_TODAY
        remindBeforeMin: 10,
      },
    });

    const firstRun = await ensureHorizon(userId, {
      userTimezone: USER_TZ,
      today: FIXED_TODAY,
    });
    expect(firstRun.createdCount).toBeGreaterThan(0);

    const created = await prisma.task.findMany({
      where: { userId, recurrenceId: recurrence.id },
      orderBy: { date: "asc" },
    });
    expect(created.length).toBe(firstRun.createdCount);
    expect(created.every((t) => t.status === "PENDING")).toBe(true);
    expect(created.every((t) => t.date >= FIXED_TODAY)).toBe(true);
    expect(created[created.length - 1].date <= "2027-03-29").toBe(true);

    const secondRun = await ensureHorizon(userId, {
      userTimezone: USER_TZ,
      today: FIXED_TODAY,
    });
    expect(secondRun.createdCount).toBe(0);
  });

  test("ensureHorizon is idempotent and does not regenerate a deleted (SKIPPED) occurrence", async () => {
    const { recurrence } = await createRecurrence(
      userId,
      {
        title: "DSA Drill",
        startTime: "09:00",
        endTime: "10:00",
        daysOfWeek: [1, 3, 5],
        startDate: FIXED_TODAY,
      },
      { userTimezone: USER_TZ, today: FIXED_TODAY }
    );

    const firstCount = await prisma.task.count({
      where: { userId, recurrenceId: recurrence.id },
    });
    expect(firstCount).toBeGreaterThan(0);

    // Running ensureHorizon again creates 0 duplicates
    const secondRun = await ensureHorizon(userId, {
      userTimezone: USER_TZ,
      today: FIXED_TODAY,
    });
    expect(secondRun.createdCount).toBe(0);

    // Delete one occurrence -> becomes SKIPPED
    const target = await prisma.task.findFirst({
      where: { userId, recurrenceId: recurrence.id, date: "2027-03-03" },
    });
    const delResult = await deleteTask(userId, target.id);
    expect(delResult.skipped).toBe(true);

    // Re-running ensureHorizon must NOT recreate or overwrite the SKIPPED row
    const thirdRun = await ensureHorizon(userId, {
      userTimezone: USER_TZ,
      today: FIXED_TODAY,
    });
    expect(thirdRun.createdCount).toBe(0);

    const refreshed = await prisma.task.findUnique({ where: { id: target.id } });
    expect(refreshed.status).toBe("SKIPPED");
  });

  test("series edit updates only today's and future PENDING tasks, never past or DONE", async () => {
    const { recurrence } = await createRecurrence(
      userId,
      {
        title: "Old Title",
        startTime: "09:00",
        endTime: "10:00",
        daysOfWeek: [1, 3, 5],
        startDate: "2027-02-26", // Friday (past relative to FIXED_TODAY)
      },
      { userTimezone: USER_TZ, today: "2027-02-26" }
    );

    // Mark today's (2027-03-01) occurrence as DONE
    await prisma.task.update({
      where: {
        recurrenceId_date: { recurrenceId: recurrence.id, date: FIXED_TODAY },
      },
      data: { status: "DONE" },
    });

    await updateRecurrence(
      userId,
      recurrence.id,
      { title: "New Title", startTime: "11:00", endTime: "12:00" },
      { userTimezone: USER_TZ, today: FIXED_TODAY }
    );

    const pastTask = await prisma.task.findUnique({
      where: {
        recurrenceId_date: { recurrenceId: recurrence.id, date: "2027-02-26" },
      },
    });
    const doneTask = await prisma.task.findUnique({
      where: {
        recurrenceId_date: { recurrenceId: recurrence.id, date: FIXED_TODAY },
      },
    });
    const futureTask = await prisma.task.findUnique({
      where: {
        recurrenceId_date: { recurrenceId: recurrence.id, date: "2027-03-03" },
      },
    });

    expect(pastTask.title).toBe("Old Title");
    expect(doneTask.title).toBe("Old Title");
    expect(doneTask.status).toBe("DONE");
    expect(futureTask.title).toBe("New Title");
    expect(futureTask.startTime).toBe("11:00");
  });

  test("series delete removes future PENDING tasks, keeps past and DONE, sets endDate to yesterday", async () => {
    const { recurrence } = await createRecurrence(
      userId,
      {
        title: "Revision",
        startTime: "15:00",
        endTime: "16:00",
        daysOfWeek: [1, 3, 5],
        startDate: "2027-02-26",
      },
      { userTimezone: USER_TZ, today: "2027-02-26" }
    );

    await prisma.task.update({
      where: {
        recurrenceId_date: { recurrenceId: recurrence.id, date: FIXED_TODAY },
      },
      data: { status: "DONE" },
    });

    await deleteRecurrence(userId, recurrence.id, {
      userTimezone: USER_TZ,
      today: FIXED_TODAY,
    });

    const updatedRec = await prisma.recurrence.findUnique({
      where: { id: recurrence.id },
    });
    expect(updatedRec.endDate).toBe("2027-02-28");

    const remaining = await prisma.task.findMany({
      where: { userId, recurrenceId: recurrence.id },
      orderBy: { date: "asc" },
    });
    expect(remaining.map((t) => `${t.date}:${t.status}`)).toEqual([
      "2027-02-26:PENDING",
      "2027-03-01:DONE",
    ]);
  });
});
