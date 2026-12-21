const express = require("express");
const requireAuth = require("../middleware/auth");
const validate = require("../middleware/validate");
const taskController = require("../controllers/task.controller");
const {
  listTasksQuerySchema,
  createTaskSchema,
  updateTaskSchema,
  moveTaskSchema,
  dayTransferSchema,
  checkConflictQuerySchema,
} = require("../utils/taskSchemas");

const router = express.Router();

// Every task route requires authentication
router.use(requireAuth);

// Static sub-routes MUST be declared before /:id routes
router.get(
  "/check-conflict",
  validate(checkConflictQuerySchema, "query"),
  taskController.checkConflict
);
router.post(
  "/move-unfinished",
  validate(dayTransferSchema),
  taskController.moveUnfinished
);
router.post("/copy-day", validate(dayTransferSchema), taskController.copyDay);

router.get("/", validate(listTasksQuerySchema, "query"), taskController.list);
router.post("/", validate(createTaskSchema), taskController.create);
router.patch("/:id", validate(updateTaskSchema), taskController.update);
router.delete("/:id", taskController.remove);
router.post("/:id/move", validate(moveTaskSchema), taskController.move);

module.exports = router;
