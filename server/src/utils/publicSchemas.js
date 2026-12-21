const { z } = require("zod");
const { IANAZone } = require("luxon");

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function isValidCalendarDate(dateStr) {
  if (!DATE_REGEX.test(dateStr)) return false;
  const [year, month, day] = dateStr.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

const slotsQuerySchema = z.object({
  date: z
    .string({ message: "date query parameter is required (YYYY-MM-DD)" })
    .trim()
    .refine((value) => isValidCalendarDate(value), {
      message: 'date must be a valid calendar date in "YYYY-MM-DD" format',
    }),
  tz: z
    .string({ message: "tz query parameter is required (IANA timezone)" })
    .trim()
    .min(1, "tz query parameter is required")
    .refine((zone) => IANAZone.isValidZone(zone), {
      message: "tz must be a valid IANA timezone (e.g. Asia/Kolkata, UTC)",
    }),
});

module.exports = {
  slotsQuerySchema,
};
