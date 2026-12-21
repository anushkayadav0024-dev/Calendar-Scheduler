import { useEffect, useState } from "react";
import { parseApiError } from "../utils/errors";

const DAY_LABELS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

// Converts flat DB rules into a 7-element array indexed by dayOfWeek (0-6)
function buildDaysState(rules) {
  return DAY_LABELS.map((_, dayOfWeek) => {
    const ranges = rules
      .filter((r) => r.dayOfWeek === dayOfWeek)
      .map((r) => ({ startTime: r.startTime, endTime: r.endTime }));

    return {
      dayOfWeek,
      enabled: ranges.length > 0,
      ranges,
    };
  });
}

export default function WeeklyHoursEditor({ initialRules, onSave }) {
  const [days, setDays] = useState(() => buildDaysState(initialRules));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [dayErrors, setDayErrors] = useState({});

  useEffect(() => {
    setDays(buildDaysState(initialRules));
  }, [initialRules]);

  function clearFeedback(dayOfWeek) {
    setSaved(false);
    setError("");
    if (dayOfWeek !== undefined) {
      setDayErrors((prev) => {
        const next = { ...prev };
        delete next[dayOfWeek];
        return next;
      });
    }
  }

  function handleToggleDay(dayOfWeek) {
    clearFeedback(dayOfWeek);
    setDays((prev) =>
      prev.map((day) => {
        if (day.dayOfWeek !== dayOfWeek) return day;
        const enabled = !day.enabled;
        return {
          ...day,
          enabled,
          ranges:
            enabled && day.ranges.length === 0
              ? [{ startTime: "09:00", endTime: "17:00" }]
              : day.ranges,
        };
      })
    );
  }

  function handleRangeChange(dayOfWeek, rangeIndex, field, value) {
    clearFeedback(dayOfWeek);
    setDays((prev) =>
      prev.map((day) => {
        if (day.dayOfWeek !== dayOfWeek) return day;
        const ranges = day.ranges.map((r, i) =>
          i === rangeIndex ? { ...r, [field]: value } : r
        );
        return { ...day, ranges };
      })
    );
  }

  function handleAddRange(dayOfWeek) {
    clearFeedback(dayOfWeek);
    setDays((prev) =>
      prev.map((day) => {
        if (day.dayOfWeek !== dayOfWeek) return day;
        return {
          ...day,
          enabled: true,
          ranges: [...day.ranges, { startTime: "14:00", endTime: "17:00" }],
        };
      })
    );
  }

  function handleRemoveRange(dayOfWeek, rangeIndex) {
    clearFeedback(dayOfWeek);
    setDays((prev) =>
      prev.map((day) => {
        if (day.dayOfWeek !== dayOfWeek) return day;
        const ranges = day.ranges.filter((_, i) => i !== rangeIndex);
        return {
          ...day,
          enabled: ranges.length > 0,
          ranges,
        };
      })
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError("");
    setDayErrors({});

    // Flatten enabled days into the API payload while remembering which day
    // owns each index so backend errors ("rules.2.endTime") map back to the day row.
    const rules = [];
    const indexToDay = [];

    for (const day of days) {
      if (!day.enabled) continue;
      for (const range of day.ranges) {
        rules.push({
          dayOfWeek: day.dayOfWeek,
          startTime: range.startTime,
          endTime: range.endTime,
        });
        indexToDay.push(day.dayOfWeek);
      }
    }

    try {
      await onSave(rules);
      setSaved(true);
    } catch (err) {
      const parsed = parseApiError(err, "Could not save weekly hours.");
      const mapped = {};
      for (const [field, message] of Object.entries(parsed.fieldErrors)) {
        const match = field.match(/^rules\.(\d+)\./);
        if (match) {
          const dayOfWeek = indexToDay[Number(match[1])];
          if (dayOfWeek !== undefined) {
            mapped[dayOfWeek] = message;
          }
        }
      }
      setDayErrors(mapped);
      setError(parsed.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Weekly Hours</h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Set the hours you are usually available each week (in your local
            timezone).
          </p>
        </div>

        <div className="flex items-center gap-3">
          {saved && (
            <span className="text-sm font-medium text-emerald-600">Saved</span>
          )}
          <button
            type="submit"
            disabled={saving}
            className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <div className="mt-6 divide-y divide-slate-100">
        {days.map((day) => (
          <div key={day.dayOfWeek} className="py-4 first:pt-0 last:pb-0">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
              <label className="flex w-36 shrink-0 items-center gap-2.5 pt-1.5 text-sm font-medium text-slate-800">
                <input
                  type="checkbox"
                  checked={day.enabled}
                  onChange={() => handleToggleDay(day.dayOfWeek)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                {DAY_LABELS[day.dayOfWeek]}
              </label>

              <div className="flex-1 space-y-2">
                {!day.enabled ? (
                  <p className="pt-1.5 text-sm text-slate-400">Unavailable</p>
                ) : (
                  day.ranges.map((range, idx) => (
                    <div key={idx} className="flex flex-wrap items-center gap-2">
                      <input
                        type="time"
                        aria-label={`${DAY_LABELS[day.dayOfWeek]} start time`}
                        value={range.startTime}
                        onChange={(e) =>
                          handleRangeChange(
                            day.dayOfWeek,
                            idx,
                            "startTime",
                            e.target.value
                          )
                        }
                        className="rounded-md border border-slate-300 px-2.5 py-1.5 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                      />
                      <span className="text-sm text-slate-400">to</span>
                      <input
                        type="time"
                        aria-label={`${DAY_LABELS[day.dayOfWeek]} end time`}
                        value={range.endTime}
                        onChange={(e) =>
                          handleRangeChange(
                            day.dayOfWeek,
                            idx,
                            "endTime",
                            e.target.value
                          )
                        }
                        className="rounded-md border border-slate-300 px-2.5 py-1.5 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveRange(day.dayOfWeek, idx)}
                        className="rounded-md px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                      >
                        Remove
                      </button>
                    </div>
                  ))
                )}

                {day.enabled && (
                  <button
                    type="button"
                    onClick={() => handleAddRange(day.dayOfWeek)}
                    className="text-xs font-medium text-indigo-600 hover:text-indigo-500"
                  >
                    + Add range
                  </button>
                )}

                {dayErrors[day.dayOfWeek] && (
                  <p role="alert" className="text-xs font-medium text-red-600">
                    {dayErrors[day.dayOfWeek]}
                  </p>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </form>
  );
}
