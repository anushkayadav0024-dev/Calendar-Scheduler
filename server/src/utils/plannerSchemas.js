const { z } = require("zod");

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

const dateSchema = z
  .string({ message: 'Date is required in "YYYY-MM-DD" format' })
  .trim()
  .refine((val) => isValidCalendarDate(val), {
    message: 'Date must be a valid calendar date in "YYYY-MM-DD" format',
  });

const overviewQuerySchema = z.object({
  date: dateSchema.optional(),
});

const repeatDaySchema = z.object({
  fromDate: dateSchema,
  toDates: z
    .array(dateSchema)
    .min(1, "Select at least one target date")
    .max(7, "You can repeat onto at most 7 dates at once"),
});

const resolveUnfinishedSchema = z.object({
  taskIds: z
    .array(z.string().trim().min(1))
    .min(1, "Select at least one task")
    .max(100, "Too many tasks selected"),
  action: z.enum(["moveToToday", "moveToTomorrow", "skip"], {
    message: "action must be moveToToday, moveToTomorrow, or skip",
  }),
});

const suggestSlotsQuerySchema = z.object({
  durationMin: z.coerce
    .number()
    .int("durationMin must be a whole number")
    .min(5, "durationMin must be at least 5 minutes")
    .max(480, "durationMin must be at most 480 minutes"),
  fromDate: dateSchema.optional(),
  days: z.coerce
    .number()
    .int("days must be a whole number")
    .min(1, "days must be at least 1")
    .max(7, "days must be at most 7")
    .optional()
    .default(7),
});

module.exports = {
  overviewQuerySchema,
  repeatDaySchema,
  resolveUnfinishedSchema,
  suggestSlotsQuerySchema,
};
