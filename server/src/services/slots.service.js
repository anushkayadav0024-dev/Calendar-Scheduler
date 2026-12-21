/**
 * Slot generation service (STUB ONLY — implementation coming in the next phase).
 */

/**
 * Computes bookable UTC time slots for a host's event type on a given date.
 *
 * Expected implementation steps:
 * 1. Load the EventType (ensure it exists and isActive) and the host's timezone.
 * 2. Check if an AvailabilityOverride exists for `date`:
 *    - If `isUnavailable` is true, return an empty array.
 *    - If custom hours exist, use `[startTime, endTime]` instead of weekly rules.
 *    - Otherwise, load the host's AvailabilityRule rows matching `date`'s weekday
 *      (in the host's local timezone).
 * 3. Convert the host's local start/end hours for `date` into UTC DateTime
 *    ranges using Luxon (so Daylight Saving Time transitions are handled cleanly).
 * 4. Slice each UTC range into candidate slots of length `eventType.durationMin`.
 * 5. Load all `CONFIRMED` Booking records for `hostId` that could overlap the day.
 * 6. Remove candidate slots that overlap any confirmed booking (accounting for
 *    `bufferBeforeMin` and `bufferAfterMin`).
 * 7. Remove slots starting before `now + eventType.minNoticeHours` or after
 *    `now + eventType.maxDaysAhead`.
 * 8. Return the remaining available slots as UTC ISO strings (e.g. `{ startAt, endAt }`),
 *    which the frontend converts to `guestTimezone` for display.
 *
 * @param {Object} params
 * @param {string} params.hostId - Host user ID
 * @param {string} params.eventTypeId - EventType ID
 * @param {string} params.date - Target date in "YYYY-MM-DD" format
 * @param {string} params.guestTimezone - Guest's IANA timezone (e.g. "America/New_York")
 * @returns {Promise<Array<{ startAt: string, endAt: string }>>} Available UTC slots
 */
async function getAvailableSlots({ hostId, eventTypeId, date, guestTimezone }) {
  // TODO: Step 1 - Load event type and host timezone from Prisma
  // TODO: Step 2 - Load AvailabilityOverride for `date`, falling back to weekly AvailabilityRule rows
  // TODO: Step 3 - Convert host-local hours to UTC intervals using Luxon (DST-aware)
  // TODO: Step 4 - Slice intervals into candidate slots of durationMin
  // TODO: Step 5 - Fetch overlapping CONFIRMED bookings for hostId
  // TODO: Step 6 - Filter out slots conflicting with bookings + buffers
  // TODO: Step 7 - Filter out slots violating minNoticeHours or maxDaysAhead
  // TODO: Step 8 - Return available UTC slots
  throw new Error("getAvailableSlots is not implemented yet");
}

module.exports = {
  getAvailableSlots,
};
