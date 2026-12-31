const { DateTime } = require("luxon");
const prisma = require("../utils/prisma");
const taskService = require("../services/task.service");

describe("task rules (future DONE blocking & duplicate prevention)", () => {
  const EMAIL = "tasks-rules-jest@example.com";
  const USER_TZ = "Asia/Kolkata";
  let userId;
  let todayStr;
  let yesterdayStr;
  let tomorrowStr;
  let twoDaysLaterStr;

  beforeAll(async () => {
    await prisma.user.deleteMany({ where: { email: EMAIL } });
    const user = await prisma.user.create({
      data: {
        name: "Task Rules Tester",
        email: EMAIL,
        passwordHash: "not-a-real-hash",
        username: "task-rules-jest",
        timezone: USER_TZ,
      },
    });
    userId = user.id;

    const today = DateTime.now().setZone(USER_TZ);
    todayStr = today.toISODate();
    yesterdayStr = today.minus({ days: 1 }).toISODate();
    tomorrowStr = today.plus({ days: 1 }).toISODate();
    twoDaysLaterStr = today.plus({ days: 2 }).toISODate();
  });

  beforeEach(async () => {
    await prisma.task.deleteMany({ where: { userId } });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: EMAIL } });
    await prisma.$disconnect();
  });

  test("rejects creating or patching a future task as DONE", async () => {
    await expect(
      taskService.createTask(
        userId,
        {
          title: "Future Study",
          date: tomorrowStr,
          startTime: "09:00",
          endTime: "10:00",
          status: "DONE",
          remindBeforeMin: 10,
        },
        { userTimezone: USER_TZ }
      )
    ).rejects.toMatchObject({
      statusCode: 400,
      message: taskService.FUTURE_DONE_MESSAGE,
    });

    const { task } = await taskService.createTask(
      userId,
      {
        title: "Future Study Pending",
        date: tomorrowStr,
        startTime: "09:00",
        endTime: "10:00",
        status: "PENDING",
        remindBeforeMin: 10,
      },
      { userTimezone: USER_TZ }
    );

    await expect(
      taskService.updateTask(
        userId,
        task.id,
        { status: "DONE" },
        { userTimezone: USER_TZ }
      )
    ).rejects.toMatchObject({
      statusCode: 400,
      message: taskService.FUTURE_DONE_MESSAGE,
    });
  });

  test("accepts marking DONE on today and on a past date", async () => {
    const fixedNow = DateTime.fromISO(`${todayStr}T18:00`, { zone: USER_TZ });
    const { task: todayTask } = await taskService.createTask(
      userId,
      {
        title: "Today DSA",
        date: todayStr,
        startTime: "09:00",
        endTime: "10:00",
        status: "PENDING",
        remindBeforeMin: 10,
      },
      { userTimezone: USER_TZ, now: fixedNow }
    );

    // Seed existing past task directly since creating new tasks on past days is blocked
    const pastTask = await prisma.task.create({
      data: {
        userId,
        title: "Yesterday Revision",
        date: yesterdayStr,
        startTime: "11:00",
        endTime: "12:00",
        status: "PENDING",
        remindBeforeMin: 10,
      },
    });

    const todayDone = await taskService.updateTask(
      userId,
      todayTask.id,
      { status: "DONE" },
      { userTimezone: USER_TZ, now: fixedNow }
    );
    const pastDone = await taskService.updateTask(
      userId,
      pastTask.id,
      { status: "DONE" },
      { userTimezone: USER_TZ, now: fixedNow }
    );

    expect(todayDone.task.status).toBe("DONE");
    expect(pastDone.task.status).toBe("DONE");
  });

  test("moving a DONE task to a future date resets its status to PENDING", async () => {
    const fixedNow = DateTime.fromISO(`${todayStr}T18:00`, { zone: USER_TZ });
    const { task: doneTask } = await taskService.createTask(
      userId,
      {
        title: "Completed Today",
        date: todayStr,
        startTime: "14:00",
        endTime: "15:00",
        status: "DONE",
        remindBeforeMin: 10,
      },
      { userTimezone: USER_TZ, now: fixedNow }
    );

    const moved = await taskService.moveTask(
      userId,
      doneTask.id,
      { date: tomorrowStr },
      { userTimezone: USER_TZ, now: fixedNow }
    );

    expect(moved.task.date).toBe(tomorrowStr);
    expect(moved.task.status).toBe("PENDING");

    // Also verify PATCH changing only date on a DONE task resets it to PENDING
    const { task: doneTask2 } = await taskService.createTask(
      userId,
      {
        title: "Completed Today 2",
        date: todayStr,
        startTime: "16:00",
        endTime: "17:00",
        status: "DONE",
        remindBeforeMin: 10,
      },
      { userTimezone: USER_TZ, now: fixedNow }
    );

    const patched = await taskService.updateTask(
      userId,
      doneTask2.id,
      { date: twoDaysLaterStr },
      { userTimezone: USER_TZ, now: fixedNow }
    );

    expect(patched.task.date).toBe(twoDaysLaterStr);
    expect(patched.task.status).toBe("PENDING");
  });

  test("copy-day twice produces no duplicates and reports copied/skipped counts", async () => {
    await prisma.task.createMany({
      data: [
        {
          userId,
          title: "DSA",
          date: todayStr,
          startTime: "09:00",
          endTime: "10:00",
          status: "DONE",
        },
        {
          userId,
          title: "Web Dev",
          date: todayStr,
          startTime: "11:00",
          endTime: "12:00",
          status: "PENDING",
        },
      ],
    });

    const first = await taskService.copyDayTasks(userId, {
      fromDate: todayStr,
      toDate: tomorrowStr,
    });
    expect(first.copied).toBe(2);
    expect(first.skipped).toBe(0);
    expect(first.tasks.every((t) => t.status === "PENDING")).toBe(true);

    const second = await taskService.copyDayTasks(userId, {
      fromDate: todayStr,
      toDate: tomorrowStr,
    });
    expect(second.copied).toBe(0);
    expect(second.skipped).toBe(2);

    const targetRows = await prisma.task.findMany({
      where: { userId, date: tomorrowStr },
    });
    expect(targetRows).toHaveLength(2);
  });

  test("move-unfinished moves PENDING tasks in place and skips exact duplicates", async () => {
    await prisma.task.createMany({
      data: [
        {
          userId,
          title: "Unique Pending",
          date: todayStr,
          startTime: "09:00",
          endTime: "10:00",
          status: "PENDING",
        },
        {
          userId,
          title: "Already Exists",
          date: todayStr,
          startTime: "11:00",
          endTime: "12:00",
          status: "PENDING",
        },
        {
          userId,
          title: "Already Exists",
          date: tomorrowStr,
          startTime: "11:00",
          endTime: "12:00",
          status: "PENDING",
        },
        {
          userId,
          title: "Finished Task",
          date: todayStr,
          startTime: "13:00",
          endTime: "14:00",
          status: "DONE",
        },
      ],
    });

    const result = await taskService.moveUnfinishedTasks(userId, {
      fromDate: todayStr,
      toDate: tomorrowStr,
    });

    expect(result.moved).toBe(1);
    expect(result.skipped).toBe(1);
    expect(result.movedTasks.map((t) => t.title)).toEqual(["Unique Pending"]);

    const tomorrowTasks = await prisma.task.findMany({
      where: { userId, date: tomorrowStr },
      orderBy: { startTime: "asc" },
    });
    expect(tomorrowTasks.map((t) => t.title)).toEqual([
      "Unique Pending",
      "Already Exists",
    ]);

    // Verify Unique Pending was moved (not copied)
    const todayTasks = await prisma.task.findMany({
      where: { userId, date: todayStr },
    });
    expect(todayTasks.map((t) => t.title)).not.toContain("Unique Pending");
  });
});
