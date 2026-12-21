const { DateTime } = require("luxon");
const prisma = require("../utils/prisma");
const AppError = require("../utils/appError");

/**
 * Pure slot-generation function (NO database access — deterministic given `now`).
 *
 * Expected implementation steps:
 * 1. Parse `date` ("YYYY-MM-DD") in `hostTimezone` using Luxon.
 *    (Tip: Luxon uses weekday 1=Mon..7=Sun, while our DB stores 0=Sun..6=Sat,
 *    so `luxonDt.weekday % 7` converts between them.)
 * 2. Determine the working ranges for that date:
 *    - If `override` exists and `override.isUnavailable` is true, return `[]`.
 *    - If `override` exists with `startTime`/`endTime`, use `[override]`.
 *    - Otherwise, filter `weeklyRules` matching that date's `dayOfWeek`.
 *    - If no ranges apply, return `[]`.
 * 3. For each range, build `start` and `end` DateTimes in `hostTimezone` (DST-aware)
 *    and convert them to UTC.
 * 4. Slice each range into candidate slots of length `eventType.durationMin` minutes
 *    (only keep slots where `slotEnd <= rangeEnd`).
 * 5. Filter out candidate slots that overlap any `CONFIRMED` booking in `bookings`,
 *    expanding each booking by `eventType.bufferBeforeMin` and `eventType.bufferAfterMin`:
 *    conflict iff `slotStart < bookingEnd + bufferAfter && slotEnd > bookingStart - bufferBefore`.
 * 6. Filter out slots starting before `now + eventType.minNoticeHours` (keep `slotStart >= minNoticeCutoff`)
 *    or starting after `now + eventType.maxDaysAhead` days (if `maxDaysAhead` is set).
 * 7. Return the remaining slot start times sorted ascending as UTC ISO strings
 *    (e.g. `["2027-03-01T09:00:00.000Z", ...]`).
 *    Note: `guestTimezone` is passed in so the function signature stays future-proof
 *    when the UI formats slots for the guest.
 *
 * @param {Object} params
 * @param {Object} params.eventType - EventType settings (durationMin, bufferBeforeMin, bufferAfterMin, minNoticeHours, maxDaysAhead)
 * @param {string} params.hostTimezone - Host's IANA timezone (e.g. "Europe/London")
 * @param {string} params.guestTimezone - Guest's IANA timezone (e.g. "Pacific/Auckland")
 * @param {string} params.date - Target host-local calendar date ("YYYY-MM-DD")
 * @param {Array<{ dayOfWeek: number, startTime: string, endTime: string }>} params.weeklyRules - Host's weekly AvailabilityRule rows
 * @param {{ date: string, isUnavailable: boolean, startTime?: string|null, endTime?: string|null }|null} params.override - AvailabilityOverride for `date`, if any
 * @param {Array<{ startAt: Date|string, endAt: Date|string, status?: string }>} params.bookings - Existing CONFIRMED bookings
 * @param {Date|string} params.now - Reference current time (injected so tests never use the real clock)
 * @returns {string[]} Available slot start times as UTC ISO strings
 */
function generateSlots({
  eventType,
  hostTimezone,
  guestTimezone,
  date,
  weeklyRules,
  override,
  bookings,
  now,
}) {
  // TODO: Implement pure slot generation logic using Luxon.
  throw new Error("Not implemented");
}

/**
 * Loads scheduling data from Prisma and delegates slot calculation to `generateSlots`.
 *
 * @param {Object} params
 * @param {string} params.username - Host's username
 * @param {string} params.slug - EventType slug
 * @param {string} params.date - Target date ("YYYY-MM-DD")
 * @param {string} params.guestTimezone - Guest's IANA timezone
 * @returns {Promise<string[]>} Available slot start times as UTC ISO strings
 */
async function getAvailableSlots({ username, slug, date, guestTimezone }) {
  const user = await prisma.user.findUnique({
    where: { username: username.toLowerCase() },
    select: {
      id: true,
      timezone: true,
    },
  });

  if (!user) {
    throw new AppError(404, "Event type not found");
  }

  const eventType = await prisma.eventType.findFirst({
    where: {
      userId: user.id,
      slug: slug.toLowerCase(),
      isActive: true,
    },
  });

  if (!eventType) {
    throw new AppError(404, "Event type not found");
  }

  // Pad the UTC booking query window by 24 hours on both sides so bookings near
  // midnight or with large buffers/timezone offsets are never missed.
  const dayUtc = DateTime.fromISO(date, { zone: "utc" });
  const windowStart = dayUtc.minus({ days: 1 }).toJSDate();
  const windowEnd = dayUtc.plus({ days: 2 }).toJSDate();

  const [weeklyRules, override, bookings] = await Promise.all([
    prisma.availabilityRule.findMany({
      where: { userId: user.id },
      orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
    }),
    prisma.availabilityOverride.findFirst({
      where: {
        userId: user.id,
        date,
      },
    }),
    prisma.booking.findMany({
      where: {
        hostId: user.id,
        status: "CONFIRMED",
        startAt: { lt: windowEnd },
        endAt: { gt: windowStart },
      },
      select: {
        startAt: true,
        endAt: true,
        status: true,
      },
    }),
  ]);

  return generateSlots({
    eventType,
    hostTimezone: user.timezone,
    guestTimezone,
    date,
    weeklyRules,
    override,
    bookings,
    now: new Date(),
  });
}

module.exports = {
  generateSlots,
  getAvailableSlots,
};
