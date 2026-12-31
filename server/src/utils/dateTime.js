const { DateTime } = require("luxon");

// Shared date and time helpers for Zod schemas and services (local "YYYY-MM-DD" / "HH:mm")

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const FUTURE_DONE_MESSAGE =
  "You can only complete tasks scheduled for today or earlier.";

function formatStartNotReachedMessage(startTime) {
  return `You can mark this task done from ${startTime}.`;
}

function timeToMinutes(timeStr) {
  const [hours, minutes] = timeStr.split(":").map(Number);
  return hours * 60 + minutes;
}

function minutesToTime(totalMinutes) {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function isValidCalendarDate(dateStr) {
  if (!DATE_REGEX.test(dateStr)) return false;
  const [year, month, day] = dateStr.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

function resolveNowInZone(nowDateTime, timezone) {
  const zone = timezone || "UTC";
  if (DateTime.isDateTime(nowDateTime)) {
    const zoned = nowDateTime.setZone(zone);
    return zoned.isValid ? zoned : DateTime.now().setZone(zone);
  }
  if (nowDateTime instanceof Date) {
    return DateTime.fromJSDate(nowDateTime, { zone });
  }
  if (typeof nowDateTime === "string") {
    const parsed = DateTime.fromISO(nowDateTime, { zone });
    if (parsed.isValid) return parsed;
  }
  const now = DateTime.now().setZone(zone);
  return now.isValid ? now : DateTime.now().setZone("UTC");
}

/**
 * Checks whether a task's start moment has arrived in the user's timezone.
 * - date < today -> allowed
 * - date > today -> rejected (FUTURE_DONE_MESSAGE)
 * - date === today -> allowed iff now >= startTime (same minute is allowed)
 */
function checkCanMarkDone({ date, startTime }, nowDateTime, timezone) {
  const now = resolveNowInZone(nowDateTime, timezone);
  const today = now.toISODate();

  if (date < today) {
    return { allowed: true, reason: null };
  }
  if (date > today) {
    return { allowed: false, reason: FUTURE_DONE_MESSAGE };
  }

  const nowMinutes = now.hour * 60 + now.minute;
  const startMinutes = timeToMinutes(startTime);
  if (nowMinutes >= startMinutes) {
    return { allowed: true, reason: null };
  }

  return {
    allowed: false,
    reason: formatStartNotReachedMessage(startTime),
  };
}

function canMarkDone(task, nowDateTime, timezone) {
  return checkCanMarkDone(task, nowDateTime, timezone).allowed;
}

module.exports = {
  TIME_REGEX,
  DATE_REGEX,
  FUTURE_DONE_MESSAGE,
  formatStartNotReachedMessage,
  timeToMinutes,
  minutesToTime,
  isValidCalendarDate,
  resolveNowInZone,
  checkCanMarkDone,
  canMarkDone,
};
