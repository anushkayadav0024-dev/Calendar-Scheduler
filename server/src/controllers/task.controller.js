const taskService = require("../services/task.service");
const conflictService = require("../services/conflict.service");

async function list(req, res, next) {
  try {
    const tasks = await taskService.listTasks(req.user.id, req.validatedQuery, {
      userTimezone: req.user.timezone,
    });
    return res.status(200).json({ tasks });
  } catch (err) {
    return next(err);
  }
}

async function checkConflict(req, res, next) {
  try {
    const { date, startTime, endTime, excludeTaskId } = req.validatedQuery;
    const conflicts = await conflictService.findConflicts({
      userId: req.user.id,
      date,
      startTime,
      endTime,
      excludeTaskId,
    });
    return res.status(200).json({ conflicts });
  } catch (err) {
    return next(err);
  }
}

async function create(req, res, next) {
  try {
    const result = await taskService.createTask(req.user.id, req.body, {
      userTimezone: req.user.timezone,
    });
    return res.status(201).json(result);
  } catch (err) {
    return next(err);
  }
}

async function update(req, res, next) {
  try {
    const result = await taskService.updateTask(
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
    const result = await taskService.deleteTask(req.user.id, req.params.id);
    return res.status(200).json({
      message: result.skipped ? "Occurrence skipped" : "Task deleted",
      skipped: result.skipped,
      ...(result.task ? { task: result.task } : {}),
    });
  } catch (err) {
    return next(err);
  }
}

async function move(req, res, next) {
  try {
    const result = await taskService.moveTask(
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

async function moveUnfinished(req, res, next) {
  try {
    const result = await taskService.moveUnfinishedTasks(
      req.user.id,
      req.body,
      { userTimezone: req.user.timezone }
    );
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

async function copyDay(req, res, next) {
  try {
    const result = await taskService.copyDayTasks(req.user.id, req.body, {
      userTimezone: req.user.timezone,
    });
    return res.status(201).json(result);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  list,
  checkConflict,
  create,
  update,
  remove,
  move,
  moveUnfinished,
  copyDay,
};
