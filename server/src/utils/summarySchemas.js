const { z } = require("zod");
const { isValidCalendarDate } = require("./dateTime");

const summaryWeekQuerySchema = z.object({
  date: z
    .string()
    .trim()
    .refine((v) => isValidCalendarDate(v), {
      message: 'date must be a valid calendar date in "YYYY-MM-DD" format',
    })
    .optional(),
});

module.exports = {
  summaryWeekQuerySchema,
};
