const { generateSlots } = require("../services/slots.service");

// Fixed reference clock used across tests so results never depend on the real time.
const BASE_NOW = new Date("2027-02-20T00:00:00.000Z");

const baseEventType = {
  durationMin: 30,
  bufferBeforeMin: 0,
  bufferAfterMin: 0,
  minNoticeHours: 0,
  maxDaysAhead: 60,
};

const mondayRule = [
  { dayOfWeek: 1, startTime: "09:00", endTime: "11:00" },
];

describe("generateSlots", () => {
  test("1. normal weekday returns expected 30-minute UTC slots", () => {
    // 2027-03-01 is a Monday
    const slots = generateSlots({
      eventType: baseEventType,
      hostTimezone: "UTC",
      guestTimezone: "UTC",
      date: "2027-03-01",
      weeklyRules: mondayRule,
      override: null,
      bookings: [],
      now: BASE_NOW,
    });

    expect(slots).toEqual([
      "2027-03-01T09:00:00.000Z",
      "2027-03-01T09:30:00.000Z",
      "2027-03-01T10:00:00.000Z",
      "2027-03-01T10:30:00.000Z",
    ]);
  });

  test("2. weekend with no rules returns an empty array", () => {
    // 2027-03-06 is a Saturday
    const slots = generateSlots({
      eventType: baseEventType,
      hostTimezone: "UTC",
      guestTimezone: "UTC",
      date: "2027-03-06",
      weeklyRules: mondayRule,
      override: null,
      bookings: [],
      now: BASE_NOW,
    });

    expect(slots).toEqual([]);
  });

  test("3. override unavailable blocks the entire day even when weekly rules exist", () => {
    const slots = generateSlots({
      eventType: baseEventType,
      hostTimezone: "UTC",
      guestTimezone: "UTC",
      date: "2027-03-01",
      weeklyRules: mondayRule,
      override: {
        date: "2027-03-01",
        isUnavailable: true,
        startTime: null,
        endTime: null,
      },
      bookings: [],
      now: BASE_NOW,
    });

    expect(slots).toEqual([]);
  });

  test("4. override with custom hours replaces weekly rules", () => {
    const slots = generateSlots({
      eventType: baseEventType,
      hostTimezone: "UTC",
      guestTimezone: "UTC",
      date: "2027-03-01",
      weeklyRules: mondayRule,
      override: {
        date: "2027-03-01",
        isUnavailable: false,
        startTime: "13:00",
        endTime: "14:00",
      },
      bookings: [],
      now: BASE_NOW,
    });

    expect(slots).toEqual([
      "2027-03-01T13:00:00.000Z",
      "2027-03-01T13:30:00.000Z",
    ]);
  });

  test("5. two ranges in one day produce slots for both ranges in order", () => {
    const slots = generateSlots({
      eventType: baseEventType,
      hostTimezone: "UTC",
      guestTimezone: "UTC",
      date: "2027-03-01",
      weeklyRules: [
        { dayOfWeek: 1, startTime: "09:00", endTime: "10:00" },
        { dayOfWeek: 1, startTime: "14:00", endTime: "15:00" },
      ],
      override: null,
      bookings: [],
      now: BASE_NOW,
    });

    expect(slots).toEqual([
      "2027-03-01T09:00:00.000Z",
      "2027-03-01T09:30:00.000Z",
      "2027-03-01T14:00:00.000Z",
      "2027-03-01T14:30:00.000Z",
    ]);
  });

  test("6. minNoticeHours excludes slots starting before now + minNoticeHours", () => {
    // now = 06:30Z, minNoticeHours = 4 => earliest allowed start is 10:30Z
    const slots = generateSlots({
      eventType: { ...baseEventType, minNoticeHours: 4 },
      hostTimezone: "UTC",
      guestTimezone: "UTC",
      date: "2027-03-01",
      weeklyRules: [{ dayOfWeek: 1, startTime: "09:00", endTime: "13:00" }],
      override: null,
      bookings: [],
      now: new Date("2027-03-01T06:30:00.000Z"),
    });

    expect(slots).toEqual([
      "2027-03-01T10:30:00.000Z",
      "2027-03-01T11:00:00.000Z",
      "2027-03-01T11:30:00.000Z",
      "2027-03-01T12:00:00.000Z",
      "2027-03-01T12:30:00.000Z",
    ]);
  });

  test("7. existing CONFIRMED booking blocks overlapping slots including buffers", () => {
    // Booking is 10:00-10:30Z with 15m before & 15m after => blocked window 09:45-10:45Z.
    // 09:00-09:30 fits, 09:30-10:00 / 10:00-10:30 / 10:30-11:00 overlap, 11:00+ fit.
    const slots = generateSlots({
      eventType: {
        ...baseEventType,
        bufferBeforeMin: 15,
        bufferAfterMin: 15,
      },
      hostTimezone: "UTC",
      guestTimezone: "UTC",
      date: "2027-03-01",
      weeklyRules: [{ dayOfWeek: 1, startTime: "09:00", endTime: "12:00" }],
      override: null,
      bookings: [
        {
          startAt: "2027-03-01T10:00:00.000Z",
          endAt: "2027-03-01T10:30:00.000Z",
          status: "CONFIRMED",
        },
        {
          // Cancelled booking must NOT block 09:00-09:30
          startAt: "2027-03-01T09:00:00.000Z",
          endAt: "2027-03-01T09:30:00.000Z",
          status: "CANCELLED",
        },
      ],
      now: BASE_NOW,
    });

    expect(slots).toEqual([
      "2027-03-01T09:00:00.000Z",
      "2027-03-01T11:00:00.000Z",
      "2027-03-01T11:30:00.000Z",
    ]);
  });

  test("8. daylight saving spring-forward day (Europe/London on 2027-03-28)", () => {
    // 2027-03-28 is a Sunday. At 01:00 GMT, London springs forward to 02:00 BST (UTC+1).
    // So 09:00-11:00 local London time is 08:00-10:00 UTC.
    const slots = generateSlots({
      eventType: baseEventType,
      hostTimezone: "Europe/London",
      guestTimezone: "UTC",
      date: "2027-03-28",
      weeklyRules: [{ dayOfWeek: 0, startTime: "09:00", endTime: "11:00" }],
      override: null,
      bookings: [],
      now: BASE_NOW,
    });

    expect(slots).toEqual([
      "2027-03-28T08:00:00.000Z",
      "2027-03-28T08:30:00.000Z",
      "2027-03-28T09:00:00.000Z",
      "2027-03-28T09:30:00.000Z",
    ]);
  });

  test("9. guest in Pacific/Auckland with host in Asia/Kolkata returns UTC slots", () => {
    // 2027-03-01 (Monday) in Asia/Kolkata (IST, UTC+5:30):
    // 18:00 IST = 12:30Z (= 2027-03-02 01:30 NZDT in Pacific/Auckland, UTC+13).
    // generateSlots returns the exact UTC ISO strings for the host's local hours.
    const slots = generateSlots({
      eventType: baseEventType,
      hostTimezone: "Asia/Kolkata",
      guestTimezone: "Pacific/Auckland",
      date: "2027-03-01",
      weeklyRules: [{ dayOfWeek: 1, startTime: "18:00", endTime: "20:00" }],
      override: null,
      bookings: [],
      now: BASE_NOW,
    });

    expect(slots).toEqual([
      "2027-03-01T12:30:00.000Z",
      "2027-03-01T13:00:00.000Z",
      "2027-03-01T13:30:00.000Z",
      "2027-03-01T14:00:00.000Z",
    ]);
  });
});
