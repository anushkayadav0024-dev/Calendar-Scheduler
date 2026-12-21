const { timesOverlap, findConflicts } = require("../services/conflict.service");
const prisma = require("../utils/prisma");

describe("timesOverlap", () => {
  test("returns true for partial overlap", () => {
    expect(timesOverlap("09:00", "11:00", "10:00", "12:00")).toBe(true);
    expect(timesOverlap("10:00", "12:00", "09:00", "11:00")).toBe(true);
  });

  test("returns false for touching boundaries", () => {
    expect(timesOverlap("10:00", "11:00", "11:00", "12:00")).toBe(false);
    expect(timesOverlap("11:00", "12:00", "10:00", "11:00")).toBe(false);
  });

  test("returns true when one range is completely contained in another", () => {
    expect(timesOverlap("09:00", "13:00", "10:00", "11:00")).toBe(true);
    expect(timesOverlap("10:00", "11:00", "09:00", "13:00")).toBe(true);
  });

  test("returns true for identical ranges", () => {
    expect(timesOverlap("09:00", "10:30", "09:00", "10:30")).toBe(true);
  });

  test("returns false for completely separate ranges", () => {
    expect(timesOverlap("08:00", "09:00", "14:00", "15:00")).toBe(false);
  });
});

describe("findConflicts", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("returns overlapping non-SKIPPED tasks and respects date, status, and excludeTaskId", async () => {
    const findManySpy = jest
      .spyOn(prisma.task, "findMany")
      .mockResolvedValue([
        {
          id: "t-overlap",
          date: "2027-03-01",
          startTime: "10:30",
          endTime: "11:30",
          status: "PENDING",
        },
        {
          id: "t-touching",
          date: "2027-03-01",
          startTime: "11:00",
          endTime: "12:00",
          status: "PENDING",
        },
        {
          id: "t-contained",
          date: "2027-03-01",
          startTime: "10:15",
          endTime: "10:45",
          status: "DONE",
        },
      ]);

    const conflicts = await findConflicts({
      userId: "user-1",
      date: "2027-03-01",
      startTime: "10:00",
      endTime: "11:00",
      excludeTaskId: "t-self",
    });

    // Verify Prisma query filters by userId, date, ignores SKIPPED, and excludes excludeTaskId
    expect(findManySpy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: "user-1",
          date: "2027-03-01",
          status: { not: "SKIPPED" },
          id: { not: "t-self" },
        },
      })
    );

    expect(conflicts.map((t) => t.id)).toEqual(["t-overlap", "t-contained"]);
  });

  test("omits id filter when excludeTaskId is not provided and handles empty results", async () => {
    const findManySpy = jest
      .spyOn(prisma.task, "findMany")
      .mockResolvedValue([]);

    const conflicts = await findConflicts({
      userId: "user-1",
      date: "2027-03-02",
      startTime: "09:00",
      endTime: "10:00",
    });

    expect(findManySpy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: "user-1",
          date: "2027-03-02",
          status: { not: "SKIPPED" },
        },
      })
    );
    expect(conflicts).toEqual([]);
  });
});

describe("findConflicts (real SQLite integration)", () => {
  const EMAIL = "conflict-test-user@example.com";
  let userId;

  beforeAll(async () => {
    await prisma.user.deleteMany({ where: { email: EMAIL } });
    const user = await prisma.user.create({
      data: {
        name: "Conflict Tester",
        email: EMAIL,
        passwordHash: "not-a-real-hash",
        username: "conflict-tester-jest",
        timezone: "UTC",
      },
    });
    userId = user.id;

    await prisma.task.createMany({
      data: [
        {
          userId,
          title: "Morning DSA",
          date: "2027-04-01",
          startTime: "09:00",
          endTime: "11:00",
          status: "PENDING",
        },
        {
          userId,
          title: "Skipped Task",
          date: "2027-04-01",
          startTime: "09:30",
          endTime: "10:30",
          status: "SKIPPED",
        },
        {
          userId,
          title: "Touching Task",
          date: "2027-04-01",
          startTime: "11:00",
          endTime: "12:00",
          status: "PENDING",
        },
        {
          userId,
          title: "Different Date",
          date: "2027-04-02",
          startTime: "09:00",
          endTime: "11:00",
          status: "PENDING",
        },
      ],
    });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: EMAIL } });
    await prisma.$disconnect();
  });

  test("ignores SKIPPED tasks, different dates, and touching boundaries", async () => {
    const conflicts = await findConflicts({
      userId,
      date: "2027-04-01",
      startTime: "09:30",
      endTime: "11:00",
    });

    expect(conflicts.map((t) => t.title)).toEqual(["Morning DSA"]);
  });

  test("excludes excludeTaskId so a task does not conflict with itself", async () => {
    const morning = await prisma.task.findFirst({
      where: { userId, title: "Morning DSA" },
    });

    const conflicts = await findConflicts({
      userId,
      date: "2027-04-01",
      startTime: "09:00",
      endTime: "11:00",
      excludeTaskId: morning.id,
    });

    expect(conflicts).toEqual([]);
  });
});
