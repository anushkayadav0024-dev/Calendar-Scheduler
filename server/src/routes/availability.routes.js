const express = require("express");
const requireAuth = require("../middleware/auth");
const validate = require("../middleware/validate");
const availabilityController = require("../controllers/availability.controller");
const {
  putAvailabilitySchema,
  createOverrideSchema,
  windowsQuerySchema,
} = require("../utils/availabilitySchemas");

const router = express.Router();

// All availability routes require authentication
router.use(requireAuth);

router.get("/", availabilityController.getRules);
router.put("/", validate(putAvailabilitySchema), availabilityController.replaceRules);
router.get(
  "/windows",
  validate(windowsQuerySchema, "query"),
  availabilityController.getWindows
);

router.get("/overrides", availabilityController.listOverrides);
router.post(
  "/overrides",
  validate(createOverrideSchema),
  availabilityController.createOverride
);
router.delete("/overrides/:id", availabilityController.deleteOverride);

module.exports = router;
