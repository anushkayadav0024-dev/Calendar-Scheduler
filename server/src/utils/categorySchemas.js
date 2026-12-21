const { z } = require("zod");

// Valid 6-digit hex color like "#6366f1"
const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

const createCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Category name is required")
    .max(40, "Category name must be at most 40 characters"),
  color: z
    .string()
    .trim()
    .regex(HEX_COLOR_REGEX, 'Color must be a valid hex string (e.g. "#6366f1")'),
});

const updateCategorySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Category name cannot be empty")
      .max(40, "Category name must be at most 40 characters")
      .optional(),
    color: z
      .string()
      .trim()
      .regex(HEX_COLOR_REGEX, 'Color must be a valid hex string (e.g. "#6366f1")')
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  });

module.exports = {
  HEX_COLOR_REGEX,
  createCategorySchema,
  updateCategorySchema,
};
