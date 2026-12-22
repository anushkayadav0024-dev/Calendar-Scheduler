const recurrenceService = require("../services/recurrence.service");

async function list(req, res, next) {
  try {
    const recurrences = await recurrenceService.listRecurrences(req.user.id);
    return res.status(200).json({ recurrences });
  } catch (err) {
    return next(err);
  }
}

async function create(req, res, next) {
  try {
    const result = await recurrenceService.createRecurrence(
      req.user.id,
      req.body,
      { userTimezone: req.user.timezone }
    );
    return res.status(201).json(result);
  } catch (err) {
    return next(err);
  }
}

async function update(req, res, next) {
  try {
    const result = await recurrenceService.updateRecurrence(
      req.user.id,
      req.params.id,
      req.body,
      { userTimezone: req.user.timezone }
    );
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

async function remove(req, res, next) {
  try {
    const result = await recurrenceService.deleteRecurrence(
      req.user.id,
      req.params.id,
      { userTimezone: req.user.timezone }
    );
    return res.status(200).json({ message: "Recurrence ended", ...result });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  list,
  create,
  update,
  remove,
};
