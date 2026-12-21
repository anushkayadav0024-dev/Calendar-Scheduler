const express = require("express");
const { rateLimit } = require("express-rate-limit");
const validate = require("../middleware/validate");
const publicController = require("../controllers/public.controller");
const { slotsQuerySchema } = require("../utils/publicSchemas");

const router = express.Router();

// Rate limit public profile endpoints to prevent scraping and abuse
const publicLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 60, // max 60 requests per window per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many requests. Please try again later.",
  },
});

router.use(publicLimiter);

router.get("/:username", publicController.getProfile);
router.get(
  "/:username/:slug/slots",
  validate(slotsQuerySchema, "query"),
  publicController.getSlots
);
router.get("/:username/:slug", publicController.getEventType);

module.exports = router;
