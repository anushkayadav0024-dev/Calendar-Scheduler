const { z } = require("zod");

const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

// Strict 24-hour "HH:mm" format (00:00 through 23:59)
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
// Strict "YYYY-MM-DD" date string (SQLite stores dates as text)
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function timeToMinutes(timeStr) {
  const [hours, minutes] = timeStr.split(":").map(Number);
  return hours * 60 + minutes;
}

// Ensures strings like "2026-02-31" are rejected even though they match DATE_REGEX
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

// Simple UTC "YYYY-MM-DD" string for today (no timezone math in Phase 2)
function getTodayDateString() {
  return new Date().toISOString().slice(0, 10);
}

const timeStringSchema = z
  .string()
  .trim()
  .regex(TIME_REGEX, 'Time must be in 24-hour "HH:mm" format (e.g. "09:00")');

const availabilityRuleSchema = z
  .object({
    dayOfWeek: z
      .number()
      .int("dayOfWeek must be a whole number")
      .min(0, "dayOfWeek must be between 0 (Sunday) and 6 (Saturday)")
      .max(6, "dayOfWeek must be between 0 (Sunday) and 6 (Saturday)"),
    startTime: timeStringSchema,
    endTime: timeStringSchema,
  })
  .refine(
    (rule) => timeToMinutes(rule.endTime) > timeToMinutes(rule.startTime),
    {
      message: "endTime must be after startTime",
      path: ["endTime"],
    }
  );

const putAvailabilitySchema = z
  .object({
    rules: z.array(availabilityRuleSchema),
  })
  .superRefine((data, ctx) => {
    // Group rules by dayOfWeek while keeping each rule's original index
    // so error paths point directly at the offending rule in the request array.
    const rulesByDay = new Map();

    data.rules.forEach((rule, index) => {
      const startMin = timeToMinutes(rule.startTime);
      const endMin = timeToMinutes(rule.endTime);

      // Skip invalid ranges already flagged by availabilityRuleSchema
      if (Number.isNaN(startMin) || Number.isNaN(endMin) || endMin <= startMin) {
        return;
      }

      if (!rulesByDay.has(rule.dayOfWeek)) {
        rulesByDay.set(rule.dayOfWeek, []);
      }

      rulesByDay.get(rule.dayOfWeek).push({
        index,
        startTime: rule.startTime,
        endTime: rule.endTime,
        startMin,
        endMin,
      });
    });

    for (const [dayOfWeek, dayRules] of rulesByDay.entries()) {
      dayRules.sort((a, b) => a.startMin - b.startMin);

      for (let i = 1; i < dayRules.length; i += 1) {
        const previous = dayRules[i - 1];
        const current = dayRules[i];

        // Back-to-back intervals (e.g. 09:00-12:00 and 12:00-15:00) are allowed;
        // strictly overlapping intervals are rejected.
        if (current.startMin < previous.endMin) {
          ctx.addIssue({
            code: "custom",
            path: ["rules", current.index, "startTime"],
            message: `${DAY_NAMES[dayOfWeek]}: ${current.startTime}-${current.endTime} overlaps with ${previous.startTime}-${previous.endTime}`,
          });
        }
      }
    }
  });

const createOverrideSchema = z
  .object({
    date: z
      .string()
      .trim()
      .refine((value) => isValidCalendarDate(value), {
        message: 'Date must be a valid calendar date in "YYYY-MM-DD" format',
      })
      .refine((value) => value >= getTodayDateString(), {
        message: "Override date cannot be in the past",
      }),
    isUnavailable: z.boolean(),
    startTime: timeStringSchema.nullable().optional(),
    endTime: timeStringSchema.nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.isUnavailable) {
      return;
    }

    if (!data.startTime) {
      ctx.addIssue({
        code: "custom",
        path: ["startTime"],
        message: "startTime is required when custom hours are enabled",
      });
    }

    if (!data.endTime) {
      ctx.addIssue({
        code: "custom",
        path: ["endTime"],
        message: "endTime is required when custom hours are enabled",
      });
    }

    if (
      data.startTime &&
      data.endTime &&
      timeToMinutes(data.endTime) <= timeToMinutes(data.startTime)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["endTime"],
        message: "endTime must be after startTime",
      });
    }
  });

function diffDaysUtc(fromDate, toDate) {
  const [fy, fm, fd] = fromDate.split("-").map(Number);
  const [ty, tm, td] = toDate.split("-").map(Number);
  return Math.round(
    (Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / (24 * 60 * 60 * 1000)
  );
}

const windowsQuerySchema = z
  .object({
    from: z
      .string({ message: 'from query parameter is required ("YYYY-MM-DD")' })
      .trim()
      .refine((v) => isValidCalendarDate(v), {
        message: 'from must be a valid calendar date in "YYYY-MM-DD" format',
      }),
    to: z
      .string({ message: 'to query parameter is required ("YYYY-MM-DD")' })
      .trim()
      .refine((v) => isValidCalendarDate(v), {
        message: 'to must be a valid calendar date in "YYYY-MM-DD" format',
      }),
  })
  .superRefine((data, ctx) => {
    if (!isValidCalendarDate(data.from) || !isValidCalendarDate(data.to)) return;
    const days = diffDaysUtc(data.from, data.to) + 1;
    if (days < 1) {
      ctx.addIssue({
        code: "custom",
        path: ["to"],
        message: '"to" date must be on or after "from" date',
      });
    } else if (days > 14) {
      ctx.addIssue({
        code: "custom",
        path: ["to"],
        message: "Date range cannot exceed 14 days",
      });
    }
  });

module.exports = {
  TIME_REGEX,
  DATE_REGEX,
  DAY_NAMES,
  timeToMinutes,
  isValidCalendarDate,
  getTodayDateString,
  timeStringSchema,
  putAvailabilitySchema,
  createOverrideSchema,
  windowsQuerySchema,
};
