const { findFreeSlots } = require("../services/planner.service");
const { computeWeekSummary } = require("../services/summary.service");

describe("findFreeSlots (always 06:00-24:00, pure)", () => {
  test("splits 06:00-24:00 around tasks, ignores SKIPPED, respects durationMin", () => {
    const slots = findFreeSlots({
      tasks: [
        {
          date: "2027-03-01",
          startTime: "06:00",
          endTime: "09:00",
          status: "PENDING",
        },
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
      { date: "2027-03-01", startTime: "11:00", endTime: "24:00" },
    ]);
  });

  test("never suggests times in the past for today and skips too-short gaps", () => {
    const slots = findFreeSlots({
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

    // Gap 11:15-12:00 is only 45m (< 60m), so only 12:30-24:00 qualifies
    expect(slots).toEqual([
      { date: "2027-03-01", startTime: "12:30", endTime: "24:00" },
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
          endTime: "11:00",
          status: "DONE",
          category: { id: "c1", name: "DSA", color: "#6366f1" },
        },
        {
          date: "2027-03-01",
          startTime: "14:00",
          endTime: "15:00",
          status: "PENDING",
          category: { id: "c1", name: "DSA", color: "#6366f1" },
        },
        {
          date: "2027-03-02",
          startTime: "10:00",
          endTime: "11:00",
          status: "DONE",
          category: null,
        },
        {
          date: "2027-03-03",
          startTime: "09:00",
          endTime: "12:00",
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
  });

  test("returns 0% and null bestDay for an empty week without dividing by zero", () => {
    const summary = computeWeekSummary([], "2027-03-01");
    expect(summary.totals.completionPct).toBe(0);
    expect(summary.bestDay).toBeNull();
  });
});
