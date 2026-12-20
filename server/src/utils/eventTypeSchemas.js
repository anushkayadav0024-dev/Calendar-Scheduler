const { z } = require("zod");

const slugSchema = z
  .string()
  .trim()
  .min(1, "Slug cannot be empty")
  .max(100, "Slug must be at most 100 characters")
  .regex(
    /^[a-z0-9-]+$/,
    "Slug may only contain lowercase letters, numbers, and hyphens"
  );

const createEventTypeSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(100, "Title must be at most 100 characters"),
  slug: slugSchema.optional(),
  description: z
    .string()
    .trim()
    .max(1000, "Description must be at most 1000 characters")
    .nullable()
    .optional(),
  durationMin: z
    .number()
    .int("durationMin must be a whole number")
    .min(5, "durationMin must be at least 5 minutes")
    .max(480, "durationMin must be at most 480 minutes"),
  bufferBeforeMin: z
    .number()
    .int("bufferBeforeMin must be a whole number")
    .min(0, "bufferBeforeMin must be at least 0")
    .max(120, "bufferBeforeMin must be at most 120")
    .optional()
    .default(0),
  bufferAfterMin: z
    .number()
    .int("bufferAfterMin must be a whole number")
    .min(0, "bufferAfterMin must be at least 0")
    .max(120, "bufferAfterMin must be at most 120")
    .optional()
    .default(0),
  minNoticeHours: z
    .number()
    .int("minNoticeHours must be a whole number")
    .min(0, "minNoticeHours cannot be negative")
    .max(720, "minNoticeHours must be at most 720")
    .optional()
    .default(4),
  maxDaysAhead: z
    .number()
    .int("maxDaysAhead must be a whole number")
    .min(1, "maxDaysAhead must be at least 1 day")
    .max(365, "maxDaysAhead must be at most 365 days")
    .optional()
    .default(60),
  isActive: z.boolean().optional().default(true),
});

// For PATCH, every field is optional (no defaults applied so omitted fields stay unchanged).
const updateEventTypeSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Title cannot be empty")
      .max(100, "Title must be at most 100 characters")
      .optional(),
    slug: slugSchema.optional(),
    description: z
      .string()
      .trim()
      .max(1000, "Description must be at most 1000 characters")
      .nullable()
      .optional(),
    durationMin: z
      .number()
      .int("durationMin must be a whole number")
      .min(5, "durationMin must be at least 5 minutes")
      .max(480, "durationMin must be at most 480 minutes")
      .optional(),
    bufferBeforeMin: z
      .number()
      .int("bufferBeforeMin must be a whole number")
      .min(0, "bufferBeforeMin must be at least 0")
      .max(120, "bufferBeforeMin must be at most 120")
      .optional(),
    bufferAfterMin: z
      .number()
      .int("bufferAfterMin must be a whole number")
      .min(0, "bufferAfterMin must be at least 0")
      .max(120, "bufferAfterMin must be at most 120")
      .optional(),
    minNoticeHours: z
      .number()
      .int("minNoticeHours must be a whole number")
      .min(0, "minNoticeHours cannot be negative")
      .max(720, "minNoticeHours must be at most 720")
      .optional(),
    maxDaysAhead: z
      .number()
      .int("maxDaysAhead must be a whole number")
      .min(1, "maxDaysAhead must be at least 1 day")
      .max(365, "maxDaysAhead must be at most 365 days")
      .optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  });

module.exports = {
  createEventTypeSchema,
  updateEventTypeSchema,
};
