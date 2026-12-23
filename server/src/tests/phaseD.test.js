const {
  isoToRuleDayOfWeek,
  ruleDayToIsoWeekday,
} = require("../utils/weekday");
const {
  getFreeWindows,
  isOutsideAvailability,
  findFreeSlots,
} = require("../services/availability.service");
const { computeWeekSummary } = require("../services/summary.service");

describe("weekday converter (ISO 1-7 <-> rule 0-6)", () => {
  test("converts Mon-Sun accurately in both directions", () => {
    const pairs = [
      [1, 1], // Mon
      [2, 2], // Tue
      [3, 3], // Wed
      [4, 4], // Thu
      [5, 5], // Fri
      [6, 6], // Sat
      [7, 0], // Sun
    ];
    for (const [iso, rule] of pairs) {
      expect(isoToRuleDayOfWeek(iso)).toBe(rule);
      expect(ruleDayToIsoWeekday(rule)).toBe(iso);
    }
  });

  test("throws RangeError on out-of-range values", () => {
    expect(() => isoToRuleDayOfWeek(0)).toThrow(RangeError);
    expect(() => isoToRuleDayOfWeek(8)).toThrow(RangeError);
    expect(() => ruleDayToIsoWeekday(-1)).toThrow(RangeError);
    expect(() => ruleDayToIsoWeekday(7)).toThrow(RangeError);
  });
});

describe("getFreeWindows (pure)", () => {
  const rules = [
    { dayOfWeek: 1, startTime: "09:00", endTime: "12:00" }, // Mon
    { dayOfWeek: 1, startTime: "14:00", endTime: "18:00" },
    { dayOfWeek: 0, startTime: "10:00", endTime: "13:00" }, // Sun
  ];

  test("uses matching weekly rule (Monday and Sunday)", () => {
    // 2027-03-01 is Monday, 2027-03-07 is Sunday
    expect(getFreeWindows("2027-03-01", rules, null)).toEqual([
      { startTime: "09:00", endTime: "12:00" },
      { startTime: "14:00", endTime: "18:00" },
    ]);
    expect(getFreeWindows("2027-03-07", rules, null)).toEqual([
      { startTime: "10:00", endTime: "13:00" },
    ]);
    // 2027-03-02 is Tuesday (no rule)
    expect(getFreeWindows("2027-03-02", rules, null)).toEqual([]);
  });

  test("override unavailable blocks the day", () => {
    expect(
      getFreeWindows("2027-03-01", rules, {
        date: "2027-03-01",
        isUnavailable: true,
        startTime: null,
        endTime: null,
      })
    ).toEqual([]);
  });

  test("override with custom hours replaces weekly rules", () => {
    expect(
      getFreeWindows("2027-03-01", rules, {
        date: "2027-03-01",
        isUnavailable: false,
        startTime: "11:00",
        endTime: "15:00",
      })
    ).toEqual([{ startTime: "11:00", endTime: "15:00" }]);
  });

  test("no rules at all defaults to 06:00-24:00", () => {
    expect(getFreeWindows("2027-03-01", [], null)).toEqual([
      { startTime: "06:00", endTime: "24:00" },
    ]);
  });
});

describe("isOutsideAvailability (pure)", () => {
  const windows = [
    { startTime: "09:00", endTime: "12:00" },
    { startTime: "14:00", endTime: "17:00" },
  ];

  test("returns false when fully inside a window", () => {
    expect(
      isOutsideAvailability({ startTime: "09:00", endTime: "11:00" }, windows)
    ).toBe(false);
  });

  test("returns true when partly outside a window", () => {
    expect(
      isOutsideAvailability({ startTime: "11:30", endTime: "12:30" }, windows)
    ).toBe(true);
  });

  test("returns true when fully outside all windows or no windows exist", () => {
    expect(
      isOutsideAvailability({ startTime: "03:00", endTime: "04:00" }, windows)
    ).toBe(true);
    expect(
      isOutsideAvailability({ startTime: "09:00", endTime: "10:00" }, [])
    ).toBe(true);
  });
});

describe("findFreeSlots (pure)", () => {
  test("splits windows around tasks, ignores SKIPPED, respects durationMin", () => {
    const slots = findFreeSlots({
      windows: [
        {
          date: "2027-03-01",
          windows: [{ startTime: "09:00", endTime: "13:00" }],
        },
      ],
      tasks: [
        {
          date: "2027-03-01",
          startTime: "10:00",
          endTime: "11:00",
          status: "PENDING",
        },
        {
          date: "2027-03-01",
          startTime: "11:00",
          endTime: "12:00",
          status: "SKIPPED",
        },
      ],
      durationMin: 60,
      fromDate: "2027-03-01",
      days: 1,
      today: "2027-02-28",
      currentTime: "08:00",
    });

    expect(slots).toEqual([
      { date: "2027-03-01", startTime: "09:00", endTime: "10:00" },
      { date: "2027-03-01", startTime: "11:00", endTime: "13:00" },
    ]);
  });

  test("never suggests times in the past for today and skips too-short gaps", () => {
    const slots = findFreeSlots({
      windows: [
        {
          date: "2027-03-01",
          windows: [{ startTime: "09:00", endTime: "14:00" }],
        },
      ],
      tasks: [
        {
          date: "2027-03-01",
          startTime: "12:00",
          endTime: "12:30",
          status: "PENDING",
        },
      ],
      durationMin: 60,
      fromDate: "2027-03-01",
      days: 1,
      today: "2027-03-01",
      currentTime: "11:15",
    });

    // Gap 11:15-12:00 is only 45m (< 60m), so only 12:30-14:00 qualifies
    expect(slots).toEqual([
      { date: "2027-03-01", startTime: "12:30", endTime: "14:00" },
    ]);
  });
});

describe("computeWeekSummary (pure)", () => {
  test("excludes SKIPPED, computes per-category & per-day totals, completion %, and bestDay", () => {
    const summary = computeWeekSummary(
      [
        {
          date: "2027-03-01",
          startTime: "09:00",
          endTime: "11:00", // 120m
          status: "DONE",
          category: { id: "c1", name: "DSA", color: "#6366f1" },
        },
        {
          date: "2027-03-01",
          startTime: "14:00",
          endTime: "15:00", // 60m
          status: "PENDING",
          category: { id: "c1", name: "DSA", color: "#6366f1" },
        },
        {
          date: "2027-03-02",
          startTime: "10:00",
          endTime: "11:00", // 60m
          status: "DONE",
          category: null,
        },
        {
          date: "2027-03-03",
          startTime: "09:00",
          endTime: "12:00", // 180m skipped -> excluded
          status: "SKIPPED",
          category: { id: "c1", name: "DSA", color: "#6366f1" },
        },
      ],
      "2027-03-01"
    );

    expect(summary.weekStart).toBe("2027-03-01");
    expect(summary.weekEnd).toBe("2027-03-07");
    expect(summary.totals).toEqual({
      plannedMinutes: 240,
      doneMinutes: 180,
      completionPct: 75,
      tasksPlanned: 3,
      tasksDone: 2,
      tasksSkipped: 1,
    });
    expect(summary.byDay).toHaveLength(7);
    expect(summary.bestDay).toEqual({
      date: "2027-03-01",
      plannedMinutes: 180,
      doneMinutes: 120,
    });

    const dsa = summary.byCategory.find((c) => c.name === "DSA");
    const uncat = summary.byCategory.find((c) => c.name === "Uncategorized");
    expect(dsa).toMatchObject({
      plannedMinutes: 180,
      doneMinutes: 120,
      completionPct: 67,
    });
    expect(uncat).toMatchObject({
      plannedMinutes: 60,
      doneMinutes: 60,
      completionPct: 100,
    });
  });

  test("returns 0% and null bestDay for an empty week without dividing by zero", () => {
    const summary = computeWeekSummary([], "2027-03-01");
    expect(summary.totals).toEqual({
      plannedMinutes: 0,
      doneMinutes: 0,
      completionPct: 0,
      tasksPlanned: 0,
      tasksDone: 0,
      tasksSkipped: 0,
    });
    expect(summary.byCategory).toEqual([]);
    expect(summary.byDay).toHaveLength(7);
    expect(summary.bestDay).toBeNull();
  });
});
