const plannerService = require("../services/planner.service");
const availabilityService = require("../services/availability.service");

async function overview(req, res, next) {
  try {
    const result = await plannerService.getOverview(req.user.id, {
      date: req.validatedQuery.date,
      userTimezone: req.user.timezone,
    });
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

async function repeatDay(req, res, next) {
  try {
    const result = await plannerService.repeatDay(req.user.id, req.body);
    return res.status(201).json(result);
  } catch (err) {
    return next(err);
  }
}

async function resolveUnfinished(req, res, next) {
  try {
    const result = await plannerService.resolveUnfinished(
      req.user.id,
      req.body,
      { userTimezone: req.user.timezone }
    );
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

async function suggestSlots(req, res, next) {
  try {
    const slots = await availabilityService.getSuggestedSlots(
      req.user.id,
      req.validatedQuery,
      { userTimezone: req.user.timezone }
    );
    return res.status(200).json({ slots });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  overview,
  repeatDay,
  resolveUnfinished,
  suggestSlots,
};
