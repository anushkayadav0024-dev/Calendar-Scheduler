const summaryService = require("../services/summary.service");

async function week(req, res, next) {
  try {
    const result = await summaryService.getWeekSummary(req.user.id, {
      date: req.validatedQuery.date,
      userTimezone: req.user.timezone,
    });
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  week,
};
