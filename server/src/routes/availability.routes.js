const express = require("express");
const requireAuth = require("../middleware/auth");
const validate = require("../middleware/validate");
const availabilityController = require("../controllers/availability.controller");
const { putAvailabilitySchema } = require("../utils/availabilitySchemas");

const router = express.Router();

// All availability routes require authentication
router.use(requireAuth);

router.get("/", availabilityController.getRules);
router.put("/", validate(putAvailabilitySchema), availabilityController.replaceRules);

module.exports = router;
