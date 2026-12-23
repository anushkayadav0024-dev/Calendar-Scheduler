const { DateTime } = require("luxon");
const prisma = require("../utils/prisma");
const { getDueReminders } = require("../services/reminder.service");
const { runReminderTick } = require("../services/reminderScheduler");
const { updateTask } = require("../services/task.service");

describe("getDueReminders (pure, fixed clock)", () => {
  const baseTask = {
    id: "t1",
    title: "Graphs Revision",
    date: "2027-03-01",
    startTime: "10:00",
    endTime: "11:00",
    status: "PENDING",
    remindBeforeMin: 10,
    category: { name: "DSA", color: "#6366f1" },
  };

  test("before reminder time is NOT due", () => {
    const due = getDueReminders({
      tasks: [baseTask],
      now: DateTime.fromISO("2027-03-01T09:49:59", { zone: "UTC" }),
      timezone: "UTC",
    });
    expect(due).toEqual([]);
  });

  test("exact reminder time IS due", () => {
    const due = getDueReminders({
      tasks: [baseTask],
      now: DateTime.fromISO("2027-03-01T09:50:00", { zone: "UTC" }),
      timezone: "UTC",
    });
    expect(due).toHaveLength(1);
    expect(due[0]).toMatchObject({
      taskId: "t1",
      title: "Graphs Revision",
      minutesUntilStart: 10,
    });
  });

  test("after start but inside 5-minute grace IS due", () => {
    const due = getDueReminders({
      tasks: [baseTask],
      now: DateTime.fromISO("2027-03-01T10:04:00", { zone: "UTC" }),
      timezone: "UTC",
    });
    expect(due).toHaveLength(1);
    expect(due[0].minutesUntilStart).toBe(-4);
  });

  test("at or after 5-minute grace is NOT due", () => {
    const due = getDueReminders({
      tasks: [baseTask],
      now: DateTime.fromISO("2027-03-01T10:05:00", { zone: "UTC" }),
      timezone: "UTC",
    });
    expect(due).toEqual([]);
  });

  test("DONE, SKIPPED, and no-reminder (0 or null) tasks are never due", () => {
    const tasks = [
      { ...baseTask, id: "done", status: "DONE" },
      { ...baseTask, id: "skip", status: "SKIPPED" },
      { ...baseTask, id: "zero", remindBeforeMin: 0 },
      { ...baseTask, id: "null", remindBeforeMin: null },
    ];
    const due = getDueReminders({
      tasks,
      now: DateTime.fromISO("2027-03-01T09:55:00", { zone: "UTC" }),
      timezone: "UTC",
    });
    expect(due).toEqual([]);
  });

  test("respects non-UTC timezone (Asia/Kolkata)", () => {
    // 10:00 IST = 04:30 UTC; reminder at 09:50 IST = 04:20 UTC
    const due = getDueReminders({
      tasks: [baseTask],
      now: new Date("2027-03-01T04:20:00.000Z"),
      timezone: "Asia/Kolkata",
    });
    expect(due).toHaveLength(1);
    expect(due[0].minutesUntilStart).toBe(10);

    const notDueInUtc = getDueReminders({
      tasks: [baseTask],
      now: new Date("2027-03-01T04:20:00.000Z"),
      timezone: "UTC",
    });
    expect(notDueInUtc).toEqual([]);
  });

  test("handles near-midnight reminder crossing into previous day", () => {
    const midnightTask = {
      ...baseTask,
      id: "midnight",
      date: "2027-03-02",
      startTime: "00:05",
      endTime: "00:45",
      remindBeforeMin: 10,
    };
    const due = getDueReminders({
      tasks: [midnightTask],
      now: DateTime.fromISO("2027-03-01T23:55:00", { zone: "Asia/Kolkata" }),
      timezone: "Asia/Kolkata",
    });
    expect(due).toHaveLength(1);
    expect(due[0].taskId).toBe("midnight");
    expect(due[0].minutesUntilStart).toBe(10);
  });
});

describe("reminderScheduler (mocked mail service, fixed clock)", () => {
  const EMAIL_ON = "sched-on-jest@example.com";
  const EMAIL_OFF = "sched-off-jest@example.com";
  let userOn;
  let userOff;

  beforeAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { in: [EMAIL_ON, EMAIL_OFF] } },
    });
    userOn = await prisma.user.create({
      data: {
        name: "On User",
        email: EMAIL_ON,
        passwordHash: "not-a-hash",
        username: "sched-on-jest",
        timezone: "UTC",
        emailReminders: true,
      },
    });
    userOff = await prisma.user.create({
      data: {
        name: "Off User",
        email: EMAIL_OFF,
        passwordHash: "not-a-hash",
        username: "sched-off-jest",
        timezone: "UTC",
        emailReminders: false,
      },
    });
  });

  beforeEach(async () => {
    await prisma.task.deleteMany({
      where: { userId: { in: [userOn.id, userOff.id] } },
    });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { in: [EMAIL_ON, EMAIL_OFF] } },
    });
    await prisma.$disconnect();
  });

  test("sends once, skips after reminderSentAt is set, resets on time edit, ignores opted-out users", async () => {
    const taskOn = await prisma.task.create({
      data: {
        userId: userOn.id,
        title: "OS Study",
        date: "2027-03-01",
        startTime: "10:00",
        endTime: "11:00",
        status: "PENDING",
        remindBeforeMin: 10,
      },
    });

    await prisma.task.create({
      data: {
        userId: userOff.id,
        title: "Opted Out Task",
        date: "2027-03-01",
        startTime: "10:00",
        endTime: "11:00",
        status: "PENDING",
        remindBeforeMin: 10,
      },
    });

    const mockMail = {
      sendMail: jest.fn().mockResolvedValue({ dryRun: true }),
    };
    const tickTime = new Date("2027-03-01T09:50:00.000Z");

    // First run sends exactly 1 email (only to userOn)
    const first = await runReminderTick({ now: tickTime, mailService: mockMail });
    expect(first.sent).toBe(1);
    expect(mockMail.sendMail).toHaveBeenCalledTimes(1);
    expect(mockMail.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: EMAIL_ON,
        subject: "Time to start: OS Study at 10:00",
      })
    );

    // Second run does NOT resend because reminderSentAt is set
    const second = await runReminderTick({ now: tickTime, mailService: mockMail });
    expect(second.sent).toBe(0);
    expect(mockMail.sendMail).toHaveBeenCalledTimes(1);

    // Editing the task's startTime resets reminderSentAt to null
    await updateTask(
      userOn.id,
      taskOn.id,
      { startTime: "10:30", endTime: "11:30" },
      { userTimezone: "UTC" }
    );
    const reloaded = await prisma.task.findUnique({ where: { id: taskOn.id } });
    expect(reloaded.reminderSentAt).toBeNull();

    // At the new reminder time (10:20Z), it sends again
    const third = await runReminderTick({
      now: new Date("2027-03-01T10:20:00.000Z"),
      mailService: mockMail,
    });
    expect(third.sent).toBe(1);
    expect(mockMail.sendMail).toHaveBeenCalledTimes(2);
  });
});
