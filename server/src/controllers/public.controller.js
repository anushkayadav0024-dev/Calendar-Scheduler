const publicService = require("../services/public.service");
const slotsService = require("../services/slots.service");

async function getProfile(req, res, next) {
  try {
    const result = await publicService.getPublicProfile(req.params.username);
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

async function getEventType(req, res, next) {
  try {
    const result = await publicService.getPublicEventType(
      req.params.username,
      req.params.slug
    );
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

async function getSlots(req, res, next) {
  try {
    const { date, tz } = req.validatedQuery;
    const slots = await slotsService.getAvailableSlots({
      username: req.params.username,
      slug: req.params.slug,
      date,
      guestTimezone: tz,
    });
    return res.status(200).json({ slots });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getProfile,
  getEventType,
  getSlots,
};
