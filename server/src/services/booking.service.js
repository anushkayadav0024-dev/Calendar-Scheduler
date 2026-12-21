/**
 * Booking service (STUB ONLY — implementation coming in the next phase).
 */

/**
 * Creates a new booking after validating slot availability inside a transaction.
 *
 * Expected implementation steps:
 * 1. Load the active EventType and host record.
 * 2. Compute `endAt = startAt + eventType.durationMin` in UTC.
 * 3. Re-verify the requested slot is still allowed by rules/overrides, minNoticeHours,
 *    and maxDaysAhead (never trust the client blindly).
 * 4. Inside a database transaction, check for any overlapping `CONFIRMED` booking
 *    for the same `hostId` (including buffers) to prevent double-booking races.
 * 5. Generate secure random `cancelToken` and `rescheduleToken` strings (e.g. crypto.randomBytes).
 * 6. Save the Booking row with `status: "CONFIRMED"` and UTC `startAt`/`endAt`.
 * 7. Trigger confirmation email via Nodemailer service (once wired).
 * 8. Return the created booking summary.
 *
 * @param {Object} params
 * @param {string} params.eventTypeId - EventType ID being booked
 * @param {string} params.guestName - Guest's full name
 * @param {string} params.guestEmail - Guest's email address
 * @param {string} params.guestTimezone - Guest's IANA timezone
 * @param {string} params.startAt - Requested start time (UTC ISO string)
 * @param {string} [params.notes] - Optional booking notes
 * @returns {Promise<Object>} Created booking
 */
async function createBooking({
  eventTypeId,
  guestName,
  guestEmail,
  guestTimezone,
  startAt,
  notes,
}) {
  // TODO: Step 1 - Validate event type exists and isActive
  // TODO: Step 2 - Calculate UTC endAt using Luxon
  // TODO: Step 3 - Verify slot fits host availability, minNoticeHours, and maxDaysAhead
  // TODO: Step 4 - Check overlapping CONFIRMED bookings inside a transaction
  // TODO: Step 5 - Generate cancelToken and rescheduleToken
  // TODO: Step 6 - Persist Booking with status "CONFIRMED"
  // TODO: Step 7 - Send confirmation email (Nodemailer)
  // TODO: Step 8 - Return created booking
  throw new Error("createBooking is not implemented yet");
}

module.exports = {
  createBooking,
};
