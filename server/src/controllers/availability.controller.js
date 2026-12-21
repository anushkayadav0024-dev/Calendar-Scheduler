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

module.exports = {
  getRules,
  replaceRules,
};
