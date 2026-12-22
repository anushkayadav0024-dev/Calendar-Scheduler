const express = require("express");
const requireAuth = require("../middleware/auth");
const validate = require("../middleware/validate");
const recurrenceController = require("../controllers/recurrence.controller");
const {
  createRecurrenceSchema,
  updateRecurrenceSchema,
} = require("../utils/recurrenceSchemas");

const router = express.Router();

router.use(requireAuth);

router.get("/", recurrenceController.list);
router.post("/", validate(createRecurrenceSchema), recurrenceController.create);
router.patch(
  "/:id",
  validate(updateRecurrenceSchema),
  recurrenceController.update
);
router.delete("/:id", recurrenceController.remove);

module.exports = router;
