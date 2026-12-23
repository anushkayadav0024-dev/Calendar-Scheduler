/**
 * Weekday convention converter.
 *
 * - AvailabilityRule.dayOfWeek (DB) uses JS convention: 0 = Sunday ... 6 = Saturday.
 * - Recurrence.daysOfWeek & Luxon DateTime.weekday use ISO convention: 1 = Monday ... 7 = Sunday.
 *
 * Keep both conventions intact and always convert through this single helper.
 */
function isoToRuleDayOfWeek(isoWeekday) {
  if (!Number.isInteger(isoWeekday) || isoWeekday < 1 || isoWeekday > 7) {
    throw new RangeError(`Expected ISO weekday 1-7, received ${isoWeekday}`);
  }
  return isoWeekday % 7;
}

function ruleDayToIsoWeekday(ruleDay) {
  if (!Number.isInteger(ruleDay) || ruleDay < 0 || ruleDay > 6) {
    throw new RangeError(`Expected rule dayOfWeek 0-6, received ${ruleDay}`);
  }
  return ruleDay === 0 ? 7 : ruleDay;
}

module.exports = {
  isoToRuleDayOfWeek,
  ruleDayToIsoWeekday,
};
