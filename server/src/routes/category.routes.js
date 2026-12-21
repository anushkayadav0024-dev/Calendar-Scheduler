const express = require("express");
const requireAuth = require("../middleware/auth");
const validate = require("../middleware/validate");
const categoryController = require("../controllers/category.controller");
const {
  createCategorySchema,
  updateCategorySchema,
} = require("../utils/categorySchemas");

const router = express.Router();

// Every category route requires a valid JWT
router.use(requireAuth);

router.get("/", categoryController.list);
router.post("/", validate(createCategorySchema), categoryController.create);
router.get("/:id", categoryController.getOne);
router.patch("/:id", validate(updateCategorySchema), categoryController.update);
router.delete("/:id", categoryController.remove);

module.exports = router;
