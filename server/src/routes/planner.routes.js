const express = require("express");
const requireAuth = require("../middleware/auth");
const validate = require("../middleware/validate");
const plannerController = require("../controllers/planner.controller");
const {
  overviewQuerySchema,
  repeatDaySchema,
  resolveUnfinishedSchema,
  suggestSlotsQuerySchema,
} = require("../utils/plannerSchemas");

const router = express.Router();

router.use(requireAuth);

router.get(
  "/overview",
  validate(overviewQuerySchema, "query"),
  plannerController.overview
);
router.get(
  "/suggest-slots",
  validate(suggestSlotsQuerySchema, "query"),
  plannerController.suggestSlots
);
router.post(
  "/repeat-day",
  validate(repeatDaySchema),
  plannerController.repeatDay
);
router.post(
  "/resolve-unfinished",
  validate(resolveUnfinishedSchema),
  plannerController.resolveUnfinished
);

module.exports = router;
