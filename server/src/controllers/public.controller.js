const publicService = require("../services/public.service");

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

module.exports = {
  getProfile,
  getEventType,
};
