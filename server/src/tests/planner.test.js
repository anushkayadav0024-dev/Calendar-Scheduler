const prisma = require("../utils/prisma");
const {
  getOverview,
  repeatDay,
  resolveUnfinished,
} = require("../services/planner.service");

describe("planner overview & repeat-day (fixed clock)", () => {
  const EMAIL = "planner-jest@example.com";
  const FIXED_TODAY = "2027-03-01";
  const USER_TZ = "UTC";
  let userId;

  beforeAll(async () => {
    await prisma.user.deleteMany({ where: { email: EMAIL } });
    const user = await prisma.user.create({
      data: {
        name: "Planner Tester",
        email: EMAIL,
        passwordHash: "not-a-real-hash",
        username: "planner-jest",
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

  test("overview computes 7-day stats, nextEmptyDay, and unfinishedFromPast", async () => {
    await prisma.task.createMany({
      data: [
        {
          userId,
          title: "Past Pending",
          date: "2027-02-27",
          startTime: "10:00",
          endTime: "11:00",
          status: "PENDING",
        },
        {
          userId,
          title: "Today Done",
          date: "2027-03-01",
          startTime: "09:00",
          endTime: "10:30",
          status: "DONE",
        },
        {
          userId,
          title: "Day 2 Block",
          date: "2027-03-02",
          startTime: "14:00",
          endTime: "16:00",
          status: "PENDING",
        },
      ],
    });

    const ov = await getOverview(userId, {
      date: FIXED_TODAY,
      today: FIXED_TODAY,
      userTimezone: USER_TZ,
    });

    expect(ov.days).toHaveLength(7);
    expect(ov.days[0]).toEqual({
      date: "2027-03-01",
      taskCount: 1,
      plannedMinutes: 90,
      doneCount: 1,
      isEmpty: false,
    });
    expect(ov.days[1].plannedMinutes).toBe(120);
    expect(ov.nextEmptyDay).toBe("2027-03-03");
    expect(ov.unfinishedFromPast).toHaveLength(1);
    expect(ov.unfinishedFromPast[0].date).toBe("2027-02-27");
    expect(ov.unfinishedFromPast[0].tasks.map((t) => t.title)).toEqual([
      "Past Pending",
    ]);
  });

  test("repeat-day copies tasks across dates and skips exact duplicates", async () => {
    await prisma.task.createMany({
      data: [
        {
          userId,
          title: "Morning DSA",
          date: "2027-03-01",
          startTime: "09:00",
          endTime: "10:00",
          status: "DONE",
        },
        {
          userId,
          title: "Morning DSA",
          date: "2027-03-02",
          startTime: "09:00",
          endTime: "10:00",
          status: "PENDING",
        },
      ],
    });

    const res = await repeatDay(userId, {
      fromDate: "2027-03-01",
      toDates: ["2027-03-02", "2027-03-03"],
    });

    expect(res.copied).toBe(1);
    expect(res.skipped).toBe(1);

    const day3 = await prisma.task.findMany({
      where: { userId, date: "2027-03-03" },
    });
    expect(day3).toHaveLength(1);
    expect(day3[0].status).toBe("PENDING");
  });

  test("resolveUnfinished moves and skips only own PENDING tasks", async () => {
    const t1 = await prisma.task.create({
      data: {
        userId,
        title: "Carry Over",
        date: "2027-02-28",
        startTime: "10:00",
        endTime: "11:00",
        status: "PENDING",
      },
    });
    const t2 = await prisma.task.create({
      data: {
        userId,
        title: "Drop Me",
        date: "2027-02-27",
        startTime: "12:00",
        endTime: "13:00",
        status: "PENDING",
      },
    });

    const moved = await resolveUnfinished(
      userId,
      { taskIds: [t1.id], action: "moveToToday" },
      { today: FIXED_TODAY, userTimezone: USER_TZ }
    );
    expect(moved.updated).toBe(1);

    const skipped = await resolveUnfinished(
      userId,
      { taskIds: [t2.id], action: "skip" },
      { today: FIXED_TODAY, userTimezone: USER_TZ }
    );
    expect(skipped.updated).toBe(1);

    const ref1 = await prisma.task.findUnique({ where: { id: t1.id } });
    const ref2 = await prisma.task.findUnique({ where: { id: t2.id } });
    expect(ref1.date).toBe(FIXED_TODAY);
    expect(ref2.status).toBe("SKIPPED");
  });
});
