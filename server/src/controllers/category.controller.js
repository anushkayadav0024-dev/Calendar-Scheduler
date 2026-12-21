const categoryService = require("../services/category.service");

async function list(req, res, next) {
  try {
    const categories = await categoryService.listCategories(req.user.id);
    return res.status(200).json({ categories });
  } catch (err) {
    return next(err);
  }
}

async function getOne(req, res, next) {
  try {
    const category = await categoryService.getCategoryById(
      req.user.id,
      req.params.id
    );
    return res.status(200).json({ category });
  } catch (err) {
    return next(err);
  }
}

async function create(req, res, next) {
  try {
    const category = await categoryService.createCategory(
      req.user.id,
      req.body
    );
    return res.status(201).json({ category });
  } catch (err) {
    return next(err);
  }
}

async function update(req, res, next) {
  try {
    const category = await categoryService.updateCategory(
      req.user.id,
      req.params.id,
      req.body
    );
    return res.status(200).json({ category });
  } catch (err) {
    return next(err);
  }
}

async function remove(req, res, next) {
  try {
    await categoryService.deleteCategory(req.user.id, req.params.id);
    return res.status(200).json({ message: "Category deleted" });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  list,
  getOne,
  create,
  update,
  remove,
};
