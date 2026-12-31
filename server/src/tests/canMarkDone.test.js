const { DateTime } = require("luxon");
const prisma = require("../utils/prisma");
const taskService = require("../services/task.service");
const {
  canMarkDone,
  checkCanMarkDone,
  FUTURE_DONE_MESSAGE,
} = require("../utils/dateTime");

describe("canMarkDone (pure helper, fixed clock)", () => {
  const TZ = "UTC";

  test("today 07:59 for an 08:00 task is rejected with exact startTime message", () => {
    const now = DateTime.fromISO("2027-03-10T07:59:00Z");
    const res = checkCanMarkDone({ date: "2027-03-10", startTime: "08:00" }, now, TZ);
    expect(res).toEqual({
      allowed: false,
      reason: "You can mark this task done from 08:00.",
    });
    expect(canMarkDone({ date: "2027-03-10", startTime: "08:00" }, now, TZ)).toBe(false);
  });

  test("exactly 08:00 and later today are allowed", () => {
    const exact = DateTime.fromISO("2027-03-10T08:00:00Z");
    const later = DateTime.fromISO("2027-03-10T14:30:00Z");
    expect(canMarkDone({ date: "2027-03-10", startTime: "08:00" }, exact, TZ)).toBe(true);
    expect(canMarkDone({ date: "2027-03-10", startTime: "08:00" }, later, TZ)).toBe(true);
  });

  test("yesterday is allowed, tomorrow is rejected with existing future message", () => {
    const now = DateTime.fromISO("2027-03-10T01:00:00Z");
    expect(canMarkDone({ date: "2027-03-09", startTime: "23:00" }, now, TZ)).toBe(true);
    expect(checkCanMarkDone({ date: "2027-03-11", startTime: "08:00" }, now, TZ)).toEqual({
      allowed: false,
      reason: FUTURE_DONE_MESSAGE,
    });
  });

  test("uses user timezone near midnight (18:30 UTC is 00:00 next day in Asia/Kolkata)", () => {
    const nowUtc = DateTime.fromISO("2027-03-10T18:30:00Z"); // 2027-03-11 00:00 IST
    // In IST, 2027-03-11 00:00 has started
    expect(
      canMarkDone({ date: "2027-03-11", startTime: "00:00" }, nowUtc, "Asia/Kolkata")
    ).toBe(true);
    // In IST, 2027-03-11 00:01 has NOT started yet
    expect(
      checkCanMarkDone({ date: "2027-03-11", startTime: "00:01" }, nowUtc, "Asia/Kolkata")
    ).toEqual({
      allowed: false,
      reason: "You can mark this task done from 00:01.",
    });
    // In UTC, 2027-03-11 is still tomorrow
    expect(
      checkCanMarkDone({ date: "2027-03-11", startTime: "00:00" }, nowUtc, "UTC")
    ).toEqual({
      allowed: false,
      reason: FUTURE_DONE_MESSAGE,
    });
  });
});

describe("taskService start-moment DONE enforcement (fixed clock)", () => {
  const EMAIL = "start-moment-jest@example.com";
  const USER_TZ = "Asia/Kolkata";
  const TODAY = "2027-03-10";
  let userId;

  beforeAll(async () => {
    await prisma.user.deleteMany({ where: { email: EMAIL } });
    const user = await prisma.user.create({
      data: {
        name: "Start Moment Tester",
        email: EMAIL,
        passwordHash: "not-a-real-hash",
        username: "start-moment-jest",
        timezone: USER_TZ,
      },
    });
    userId = user.id;
  });

  beforeEach(async () => {
    await prisma.task.deleteMany({ where: { userId } });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: EMAIL } });
    await prisma.$disconnect();
  });

  test("rejects DONE at 07:59, allows at 08:00, allows DONE->PENDING, resets DONE when startTime moves later", async () => {
    const at0759 = DateTime.fromISO(`${TODAY}T07:59:00`, { zone: USER_TZ });
    const at0800 = DateTime.fromISO(`${TODAY}T08:00:00`, { zone: USER_TZ });

    const { task } = await taskService.createTask(
      userId,
      {
        title: "Morning DSA",
        date: TODAY,
        startTime: "08:00",
        endTime: "09:00",
        status: "PENDING",
        remindBeforeMin: 10,
      },
      { userTimezone: USER_TZ, now: at0759 }
    );

    // 07:59 -> rejected
    await expect(
      taskService.updateTask(userId, task.id, { status: "DONE" }, { userTimezone: USER_TZ, now: at0759 })
    ).rejects.toMatchObject({
      statusCode: 400,
      message: "You can mark this task done from 08:00.",
    });

    // 08:00 -> allowed
    const done = await taskService.updateTask(
      userId,
      task.id,
      { status: "DONE" },
      { userTimezone: USER_TZ, now: at0800 }
    );
    expect(done.task.status).toBe("DONE");

    // Editing a DONE task to a later start time (10:00 while now is 08:00) resets status to PENDING
    const shifted = await taskService.updateTask(
      userId,
      task.id,
      { startTime: "10:00", endTime: "11:00" },
      { userTimezone: USER_TZ, now: at0800 }
    );
    expect(shifted.task.status).toBe("PENDING");

    // Mark DONE at 10:00, then DONE -> PENDING at 07:59 is always allowed
    const at1000 = DateTime.fromISO(`${TODAY}T10:00:00`, { zone: USER_TZ });
    await taskService.updateTask(
      userId,
      task.id,
      { status: "DONE" },
      { userTimezone: USER_TZ, now: at1000 }
    );
    const reverted = await taskService.updateTask(
      userId,
      task.id,
      { status: "PENDING" },
      { userTimezone: USER_TZ, now: at0759 }
    );
    expect(reverted.task.status).toBe("PENDING");
  });
});
