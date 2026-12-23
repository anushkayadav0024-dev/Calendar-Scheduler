const availabilityService = require("../services/availability.service");

async function getRules(req, res, next) {
  try {
    const rules = await availabilityService.getWeeklyRules(req.user.id);
    return res.status(200).json({ rules });
  } catch (err) {
    return next(err);
  }
}

async function replaceRules(req, res, next) {
  try {
    const rules = await availabilityService.replaceWeeklyRules(
      req.user.id,
      req.body.rules
    );
    return res.status(200).json({ rules });
  } catch (err) {
    return next(err);
  }
}

async function listOverrides(req, res, next) {
  try {
    const overrides = await availabilityService.listUpcomingOverrides(req.user.id);
    return res.status(200).json({ overrides });
  } catch (err) {
    return next(err);
  }
}

async function createOverride(req, res, next) {
  try {
    const override = await availabilityService.createOverride(
      req.user.id,
      req.body
    );
    return res.status(201).json({ override });
  } catch (err) {
    return next(err);
  }
}

async function deleteOverride(req, res, next) {
  try {
    await availabilityService.deleteOverride(req.user.id, req.params.id);
    return res.status(200).json({ message: "Override deleted" });
  } catch (err) {
    return next(err);
  }
}

async function getWindows(req, res, next) {
  try {
    const days = await availabilityService.getWindowsForRange(
      req.user.id,
      req.validatedQuery
    );
    return res.status(200).json({ days });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getRules,
  replaceRules,
  listOverrides,
  createOverride,
  deleteOverride,
  getWindows,
};
