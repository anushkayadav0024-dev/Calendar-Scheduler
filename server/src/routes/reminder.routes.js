const express = require("express");
const requireAuth = require("../middleware/auth");
const reminderController = require("../controllers/reminder.controller");

const router = express.Router();

router.use(requireAuth);

router.get("/due", reminderController.due);
router.post("/test-email", reminderController.testEmail);

module.exports = router;
