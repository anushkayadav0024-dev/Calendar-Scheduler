const { z } = require("zod");
const { IANAZone } = require("luxon");

const timezoneSchema = z
  .string()
  .trim()
  .min(1, "Timezone is required")
  .max(64, "Timezone must be at most 64 characters")
  .refine((tz) => IANAZone.isValidZone(tz), {
    message: "Please provide a valid IANA timezone (e.g. Asia/Kolkata, UTC)",
  });

const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must be at most 100 characters"),
  email: z.string().trim().toLowerCase().email("Please enter a valid email"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password must be at most 128 characters"),
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters")
    .max(30, "Username must be at most 30 characters")
    .regex(
      /^[a-z0-9-]+$/,
      "Username may only contain lowercase letters, numbers, and hyphens"
    ),
  timezone: timezoneSchema.optional().default("UTC"),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Please enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

const updateMeSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters")
      .max(100, "Name must be at most 100 characters")
      .optional(),
    timezone: timezoneSchema.optional(),
    defaultRemindBeforeMin: z
      .number()
      .int("defaultRemindBeforeMin must be a whole number")
      .min(0, "defaultRemindBeforeMin must be between 0 and 120")
      .max(120, "defaultRemindBeforeMin must be between 0 and 120")
      .optional(),
    emailReminders: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  });

module.exports = {
  registerSchema,
  loginSchema,
  updateMeSchema,
};
