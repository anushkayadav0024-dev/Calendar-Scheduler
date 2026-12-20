const eventTypeService = require("../services/eventType.service");

// Thin controllers: pass req.user.id + validated input to the service layer.

async function list(req, res, next) {
  try {
    const eventTypes = await eventTypeService.listEventTypes(req.user.id);
    return res.status(200).json({ eventTypes });
  } catch (err) {
    return next(err);
  }
}

async function getOne(req, res, next) {
  try {
    const eventType = await eventTypeService.getEventTypeById(
      req.user.id,
      req.params.id
    );
    return res.status(200).json({ eventType });
  } catch (err) {
    return next(err);
  }
}

async function create(req, res, next) {
  try {
    const eventType = await eventTypeService.createEventType(
      req.user.id,
      req.body
    );
    return res.status(201).json({ eventType });
  } catch (err) {
    return next(err);
  }
}

async function update(req, res, next) {
  try {
    const eventType = await eventTypeService.updateEventType(
      req.user.id,
      req.params.id,
      req.body
    );
    return res.status(200).json({ eventType });
  } catch (err) {
    return next(err);
  }
}

async function remove(req, res, next) {
  try {
    await eventTypeService.deleteEventType(req.user.id, req.params.id);
    return res.status(200).json({ message: "Event type deleted" });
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
