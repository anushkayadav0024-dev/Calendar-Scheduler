const { z } = require("zod");
const { TIME_REGEX, timeToMinutes } = require("./availabilitySchemas");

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

const timeSchema = z
  .string({ message: 'Time is required in 24-hour "HH:mm" format' })
  .trim()
  .regex(TIME_REGEX, 'Time must be in 24-hour "HH:mm" format (e.g. "09:00")');

const daysOfWeekSchema = z
  .array(
    z
      .number()
      .int("Day must be a whole number between 1 (Mon) and 7 (Sun)")
      .min(1, "Day must be between 1 (Mon) and 7 (Sun)")
      .max(7, "Day must be between 1 (Mon) and 7 (Sun)")
  )
  .min(1, "Select at least one day of the week");

const createRecurrenceSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Title is required")
      .max(100, "Title must be at most 100 characters"),
    notes: z
      .string()
      .trim()
      .max(2000, "Notes must be at most 2000 characters")
      .nullable()
      .optional(),
    categoryId: z.string().trim().min(1).nullable().optional(),
    startTime: timeSchema,
    endTime: timeSchema,
    daysOfWeek: daysOfWeekSchema,
    startDate: dateSchema,
    endDate: dateSchema.nullable().optional(),
    remindBeforeMin: z
      .number()
      .int("remindBeforeMin must be a whole number")
      .min(0, "remindBeforeMin cannot be negative")
      .max(1440, "remindBeforeMin must be at most 1440 minutes")
      .optional()
      .default(10),
  })
  .refine((data) => timeToMinutes(data.endTime) > timeToMinutes(data.startTime), {
    message: "endTime must be after startTime",
    path: ["endTime"],
  })
  .refine((data) => !data.endDate || data.endDate >= data.startDate, {
    message: "endDate cannot be before startDate",
    path: ["endDate"],
  });

const updateRecurrenceSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Title cannot be empty")
      .max(100, "Title must be at most 100 characters")
      .optional(),
    notes: z
      .string()
      .trim()
      .max(2000, "Notes must be at most 2000 characters")
      .nullable()
      .optional(),
    categoryId: z.string().trim().min(1).nullable().optional(),
    startTime: timeSchema.optional(),
    endTime: timeSchema.optional(),
    daysOfWeek: daysOfWeekSchema.optional(),
    startDate: dateSchema.optional(),
    endDate: dateSchema.nullable().optional(),
    remindBeforeMin: z
      .number()
      .int("remindBeforeMin must be a whole number")
      .min(0, "remindBeforeMin cannot be negative")
      .max(1440, "remindBeforeMin must be at most 1440 minutes")
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  });

module.exports = {
  createRecurrenceSchema,
  updateRecurrenceSchema,
};
