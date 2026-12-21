const { z } = require("zod");
const { TIME_REGEX, timeToMinutes } = require("./availabilitySchemas");

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MAX_RANGE_DAYS = 62;

const TASK_STATUSES = ["PENDING", "DONE", "SKIPPED"];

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

function diffDaysUtc(fromDate, toDate) {
  const msPerDay = 24 * 60 * 60 * 1000;
  const [fy, fm, fd] = fromDate.split("-").map(Number);
  const [ty, tm, td] = toDate.split("-").map(Number);
  const start = Date.UTC(fy, fm - 1, fd);
  const end = Date.UTC(ty, tm - 1, td);
  return Math.round((end - start) / msPerDay);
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

const statusSchema = z.enum(TASK_STATUSES, {
  message: "Status must be PENDING, DONE, or SKIPPED",
});

const listTasksQuerySchema = z
  .object({
    from: dateSchema,
    to: dateSchema,
  })
  .superRefine((data, ctx) => {
    if (!isValidCalendarDate(data.from) || !isValidCalendarDate(data.to)) return;
    const days = diffDaysUtc(data.from, data.to);
    if (days < 0) {
      ctx.addIssue({
        code: "custom",
        path: ["to"],
        message: '"to" date must be on or after "from" date',
      });
    } else if (days > MAX_RANGE_DAYS) {
      ctx.addIssue({
        code: "custom",
        path: ["to"],
        message: `Date range cannot exceed ${MAX_RANGE_DAYS} days`,
      });
    }
  });

const createTaskSchema = z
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
    date: dateSchema,
    startTime: timeSchema,
    endTime: timeSchema,
    status: statusSchema.optional().default("PENDING"),
    recurrenceId: z.string().trim().min(1).nullable().optional(),
    remindBeforeMin: z
      .number()
      .int("remindBeforeMin must be a whole number")
      .min(0, "remindBeforeMin cannot be negative")
      .max(1440, "remindBeforeMin must be at most 1440 minutes")
      .optional()
      .default(10),
  })
  .refine(
    (task) => timeToMinutes(task.endTime) > timeToMinutes(task.startTime),
    {
      message: "endTime must be after startTime",
      path: ["endTime"],
    }
  );

const updateTaskSchema = z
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
    date: dateSchema.optional(),
    startTime: timeSchema.optional(),
    endTime: timeSchema.optional(),
    status: statusSchema.optional(),
    recurrenceId: z.string().trim().min(1).nullable().optional(),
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

const moveTaskSchema = z.object({
  date: dateSchema,
  startTime: timeSchema.optional(),
  endTime: timeSchema.optional(),
});

const dayTransferSchema = z
  .object({
    fromDate: dateSchema,
    toDate: dateSchema,
  })
  .refine((data) => data.fromDate !== data.toDate, {
    message: "toDate must be different from fromDate",
    path: ["toDate"],
  });

const checkConflictQuerySchema = z
  .object({
    date: dateSchema,
    startTime: timeSchema,
    endTime: timeSchema,
    excludeTaskId: z.string().trim().min(1).optional(),
  })
  .refine(
    (data) => timeToMinutes(data.endTime) > timeToMinutes(data.startTime),
    {
      message: "endTime must be after startTime",
      path: ["endTime"],
    }
  );

module.exports = {
  TASK_STATUSES,
  MAX_RANGE_DAYS,
  listTasksQuerySchema,
  createTaskSchema,
  updateTaskSchema,
  moveTaskSchema,
  dayTransferSchema,
  checkConflictQuerySchema,
};
