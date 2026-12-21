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

function timeToMinutes(timeStr) {
  const [hours, minutes] = timeStr.split(":").map(Number);
  return hours * 60 + minutes;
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

module.exports = {
  TIME_REGEX,
  DAY_NAMES,
  timeToMinutes,
  timeStringSchema,
  putAvailabilitySchema,
};
