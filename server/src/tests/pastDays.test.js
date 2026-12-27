const prisma = require("../utils/prisma");
const {
  PAST_DATE_MESSAGE,
  createTask,
  updateTask,
  moveTask,
  copyDayTasks,
  moveUnfinishedTasks,
} = require("../services/task.service");
const { createRecurrence } = require("../services/recurrence.service");
const { repeatDay } = require("../services/planner.service");

describe("no scheduling on past days (fixed clock)", () => {
  const EMAIL = "past-days-jest@example.com";
  const TODAY = "2027-03-10";
  const YESTERDAY = "2027-03-09";
  const TOMORROW = "2027-03-11";
  const USER_TZ = "UTC";
  let userId;

  beforeAll(async () => {
    await prisma.user.deleteMany({ where: { email: EMAIL } });
    const user = await prisma.user.create({
      data: {
        name: "Past Days Tester",
        email: EMAIL,
        passwordHash: "not-a-hash",
        username: "past-days-jest",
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

  test("creating on yesterday fails; today and tomorrow succeed", async () => {
    await expect(
      createTask(
        userId,
        {
          title: "Late plan",
          date: YESTERDAY,
          startTime: "09:00",
          endTime: "10:00",
          status: "PENDING",
        },
        { userTimezone: USER_TZ, today: TODAY }
      )
    ).rejects.toMatchObject({ statusCode: 400, message: PAST_DATE_MESSAGE });

    const todayRes = await createTask(
      userId,
      {
        title: "Today plan",
        date: TODAY,
        startTime: "09:00",
        endTime: "10:00",
        status: "PENDING",
      },
      { userTimezone: USER_TZ, today: TODAY }
    );
    const tomorrowRes = await createTask(
      userId,
      {
        title: "Tomorrow plan",
        date: TOMORROW,
        startTime: "09:00",
        endTime: "10:00",
        status: "PENDING",
      },
      { userTimezone: USER_TZ, today: TODAY }
    );

    expect(todayRes.task.date).toBe(TODAY);
    expect(tomorrowRes.task.date).toBe(TOMORROW);
  });

  test("moving or patching a task to a past date fails", async () => {
    const { task } = await createTask(
      userId,
      {
        title: "Keep me",
        date: TODAY,
        startTime: "10:00",
        endTime: "11:00",
        status: "PENDING",
      },
      { userTimezone: USER_TZ, today: TODAY }
    );

    await expect(
      moveTask(userId, task.id, { date: YESTERDAY }, { userTimezone: USER_TZ, today: TODAY })
    ).rejects.toMatchObject({ statusCode: 400, message: PAST_DATE_MESSAGE });

    await expect(
      updateTask(userId, task.id, { date: YESTERDAY }, { userTimezone: USER_TZ, today: TODAY })
    ).rejects.toMatchObject({ statusCode: 400, message: PAST_DATE_MESSAGE });

    await expect(
      moveUnfinishedTasks(
        userId,
        { fromDate: TODAY, toDate: YESTERDAY },
        { userTimezone: USER_TZ, today: TODAY }
      )
    ).rejects.toMatchObject({ statusCode: 400, message: PAST_DATE_MESSAGE });
  });

  test("copying FROM yesterday TO today works; copying TO yesterday fails", async () => {
    await prisma.task.create({
      data: {
        userId,
        title: "Yesterday DSA",
        date: YESTERDAY,
        startTime: "09:00",
        endTime: "10:00",
        status: "PENDING",
      },
    });

    const ok = await copyDayTasks(
      userId,
      { fromDate: YESTERDAY, toDate: TODAY },
      { userTimezone: USER_TZ, today: TODAY }
    );
    expect(ok.copied).toBe(1);
    expect(ok.tasks[0].date).toBe(TODAY);

    await expect(
      copyDayTasks(
        userId,
        { fromDate: TODAY, toDate: YESTERDAY },
        { userTimezone: USER_TZ, today: TODAY }
      )
    ).rejects.toMatchObject({ statusCode: 400, message: PAST_DATE_MESSAGE });

    await expect(
      repeatDay(
        userId,
        { fromDate: TODAY, toDates: [TOMORROW, YESTERDAY] },
        { userTimezone: USER_TZ, today: TODAY }
      )
    ).rejects.toMatchObject({ statusCode: 400, message: PAST_DATE_MESSAGE });
  });

  test("marking an existing past task DONE is allowed", async () => {
    const pastTask = await prisma.task.create({
      data: {
        userId,
        title: "Yesterday Revision",
        date: YESTERDAY,
        startTime: "14:00",
        endTime: "15:00",
        status: "PENDING",
      },
    });

    const updated = await updateTask(
      userId,
      pastTask.id,
      { status: "DONE" },
      { userTimezone: USER_TZ, today: TODAY }
    );
    expect(updated.task.status).toBe("DONE");
  });

  test("recurrence with a past startDate fails", async () => {
    await expect(
      createRecurrence(
        userId,
        {
          title: "Daily Study",
          startTime: "09:00",
          endTime: "10:00",
          daysOfWeek: [1, 2, 3],
          startDate: YESTERDAY,
        },
        { userTimezone: USER_TZ, today: TODAY }
      )
    ).rejects.toMatchObject({ statusCode: 400, message: PAST_DATE_MESSAGE });
  });
});
