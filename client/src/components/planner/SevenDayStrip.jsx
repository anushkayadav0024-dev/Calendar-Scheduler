import { useEffect, useRef, useState } from "react";
import { DateTime } from "luxon";
import { repeatDayApi } from "../../api/planner";
import { parseApiError } from "../../utils/errors";
import { addDays } from "../../utils/time";

function formatHours(minutes) {
  if (!minutes) return "0h";
  const hrs = minutes / 60;
  return Number.isInteger(hrs) ? `${hrs}h` : `${hrs.toFixed(1)}h`;
}

function formatChipDate(dateStr) {
  return DateTime.fromISO(dateStr).toFormat("ccc d");
}

function formatFullWeekday(dateStr) {
  return DateTime.fromISO(dateStr).toFormat("cccc");
}

export default function SevenDayStrip({
  overview,
  loading,
  error,
  selectedDate,
  todayStr,
  onSelectDay,
  onPlanDay,
  onRetry,
  onAfterRepeat,
}) {
  const [repeatOpen, setRepeatOpen] = useState(false);
  const [repeatTargets, setRepeatTargets] = useState([]);
  const [repeating, setRepeating] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const inFlightRef = useRef(false);

  const sourceDate = selectedDate || todayStr;

  // Suggest the next 7 days after sourceDate for "Repeat this day on..."
  const nextDays = Array.from({ length: 7 }, (_, i) =>
    addDays(sourceDate, i + 1)
  );

  useEffect(() => {
    setRepeatTargets([]);
  }, [sourceDate]);

  if (error) {
    return (
      <div
        role="alert"
        className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
      >
        <span>{error}</span>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="shrink-0 font-medium underline"
          >
            Retry
          </button>
        )}
      </div>
    );
  }

  if (loading && !overview) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 text-center text-sm text-slate-500 shadow-sm">
        Loading 7-day plan...
      </div>
    );
  }

  if (!overview) return null;

  const { days, nextEmptyDay } = overview;
  const plannedCount = days.filter((d) => !d.isEmpty).length;

  function toggleTarget(date) {
    setRepeatTargets((prev) =>
      prev.includes(date) ? prev.filter((d) => d !== date) : [...prev, date]
    );
  }

  async function handleRepeatSubmit(e) {
    e.preventDefault();
    if (repeatTargets.length === 0 || inFlightRef.current) return;
    inFlightRef.current = true;
    setRepeating(true);
    setFeedback(null);

    try {
      const result = await repeatDayApi({
        fromDate: sourceDate,
        toDates: repeatTargets,
      });
      const parts = [];
      if (result.copied > 0) {
        parts.push(
          `Copied ${result.copied} ${result.copied === 1 ? "task" : "tasks"}`
        );
      }
      if (result.skipped > 0) {
        parts.push(
          `${result.copied > 0 ? "skipped" : "Skipped"} ${result.skipped} that already ${
            result.skipped === 1 ? "exists" : "exist"
          }`
        );
      }
      const conflictCount = result.conflicts?.length || 0;
      const conflictSuffix =
        conflictCount > 0
          ? ` (${conflictCount} ${conflictCount === 1 ? "conflict" : "conflicts"})`
          : "";

      setFeedback({
        tone: conflictCount > 0 ? "warning" : result.copied > 0 ? "success" : "info",
        message:
          parts.length > 0
            ? `${parts.join(", ")}.${conflictSuffix}`
            : "No tasks on this day to repeat.",
      });
      setRepeatTargets([]);
      setRepeatOpen(false);
      await onAfterRepeat?.();
    } catch (err) {
      setFeedback({
        tone: "error",
        message: parseApiError(err, "Failed to repeat day.").message,
      });
    } finally {
      inFlightRef.current = false;
      setRepeating(false);
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">
            {plannedCount} of 7 days planned.{" "}
            <span className="font-normal text-slate-600">
              {nextEmptyDay
                ? `Plan ${formatFullWeekday(nextEmptyDay)} to keep your week full.`
                : "Your entire week is planned!"}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onPlanDay?.(nextEmptyDay || sourceDate)}
            className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-700"
          >
            Plan this day
          </button>
          <button
            type="button"
            onClick={() => {
              setRepeatOpen((prev) => !prev);
              setFeedback(null);
            }}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Repeat this day on...
          </button>
        </div>
      </div>

      {/* 7 day chips */}
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {days.map((day) => {
          const isSelected = day.date === selectedDate;
          const isToday = day.date === todayStr;

          return (
            <button
              key={day.date}
              type="button"
              onClick={() => onSelectDay?.(day.date)}
              className={`rounded-lg border px-2.5 py-2 text-left transition ${
                isSelected
                  ? "border-indigo-500 bg-indigo-50 ring-1 ring-indigo-500"
                  : day.isEmpty
                    ? "border-amber-300 bg-amber-50/70 hover:border-amber-400"
                    : "border-slate-200 bg-slate-50/60 hover:border-indigo-300"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-semibold text-slate-900">
                  {formatChipDate(day.date)}
                </span>
                {isToday && (
                  <span className="rounded bg-indigo-600 px-1 py-0.5 text-[9px] font-semibold uppercase text-white">
                    Today
                  </span>
                )}
              </div>
              {day.isEmpty ? (
                <p className="mt-1 text-[11px] font-medium text-amber-800">
                  empty
                </p>
              ) : (
                <p className="mt-1 text-[11px] text-slate-600">
                  {day.taskCount} {day.taskCount === 1 ? "task" : "tasks"} ·{" "}
                  {formatHours(day.plannedMinutes)}
                </p>
              )}
            </button>
          );
        })}
      </div>

      {repeatOpen && (
        <form
          onSubmit={handleRepeatSubmit}
          className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3"
        >
          <p className="text-xs font-medium text-slate-700">
            Copy tasks from <span className="font-semibold">{sourceDate}</span>{" "}
            onto:
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {nextDays.map((date) => {
              const checked = repeatTargets.includes(date);
              return (
                <label
                  key={date}
                  className={`flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                    checked
                      ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                      : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={repeating}
                    onChange={() => toggleTarget(date)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                  />
                  {formatChipDate(date)}
                </label>
              );
            })}
          </div>
          <div className="mt-3 flex items-center gap-2">
            <button
              type="submit"
              disabled={repeating || repeatTargets.length === 0}
              className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {repeating ? "Copying..." : "Repeat selected days"}
            </button>
            <button
              type="button"
              onClick={() => setRepeatOpen(false)}
              disabled={repeating}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {feedback && (
        <div
          role="status"
          className={`mt-3 rounded-md border px-3 py-2 text-xs font-medium ${
            feedback.tone === "error"
              ? "border-red-200 bg-red-50 text-red-700"
              : feedback.tone === "warning"
                ? "border-amber-300 bg-amber-50 text-amber-900"
                : feedback.tone === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-slate-200 bg-slate-50 text-slate-700"
          }`}
        >
          {feedback.message}
        </div>
      )}
    </section>
  );
}
