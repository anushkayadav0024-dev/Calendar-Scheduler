const express = require("express");
const requireAuth = require("../middleware/auth");
const validate = require("../middleware/validate");
const eventTypeController = require("../controllers/eventType.controller");
const {
  createEventTypeSchema,
  updateEventTypeSchema,
} = require("../utils/eventTypeSchemas");

const router = express.Router();

// Every event type route requires a valid JWT
router.use(requireAuth);

router.get("/", eventTypeController.list);
router.post("/", validate(createEventTypeSchema), eventTypeController.create);
router.get("/:id", eventTypeController.getOne);
router.patch("/:id", validate(updateEventTypeSchema), eventTypeController.update);
router.delete("/:id", eventTypeController.remove);

module.exports = router;
