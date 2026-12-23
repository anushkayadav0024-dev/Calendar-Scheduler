const express = require("express");
const requireAuth = require("../middleware/auth");
const validate = require("../middleware/validate");
const summaryController = require("../controllers/summary.controller");
const { summaryWeekQuerySchema } = require("../utils/summarySchemas");

const router = express.Router();

router.use(requireAuth);

router.get(
  "/week",
  validate(summaryWeekQuerySchema, "query"),
  summaryController.week
);

module.exports = router;
