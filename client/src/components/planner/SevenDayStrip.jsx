import { useEffect, useRef, useState } from "react";
import { DateTime } from "luxon";
import { repeatDayApi } from "../../api/planner";
import { parseApiError } from "../../utils/errors";
import { addDays, isPastDate } from "../../utils/time";
import { Badge, Button, Card, ProgressBar, Skeleton } from "../ui";
import { PlusIcon, RepeatIcon } from "../ui/Icons";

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
  // Repeat target dates must be today or later (never past days)
  const repeatBase = sourceDate < todayStr ? todayStr : sourceDate;
  const nextDays = Array.from({ length: 7 }, (_, i) =>
    addDays(repeatBase, i + (sourceDate < todayStr ? 0 : 1))
  );

  useEffect(() => {
    setRepeatTargets([]);
  }, [sourceDate]);

  if (error) {
    return (
      <div
        role="alert"
        className="flex items-center justify-between gap-3 rounded-2xl border border-coral-300 bg-coral-50 px-4 py-3 text-sm text-coral-900 dark:border-[#7D3A46] dark:bg-[#3A1C23] dark:text-[#FF9E9E]"
      >
        <span>{error}</span>
        {onRetry && (
          <Button variant="dangerOutline" size="sm" onClick={onRetry}>
            Retry
          </Button>
        )}
      </div>
    );
  }

  if (loading && !overview) {
    return (
      <Card className="p-5">
        <Skeleton className="h-5 w-64" />
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
          {Array.from({ length: 7 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      </Card>
    );
  }

  if (!overview) return null;

  const { days, nextEmptyDay } = overview;
  const plannedCount = days.filter((d) => !d.isEmpty).length;
  const safePlanDate =
    nextEmptyDay && !isPastDate(nextEmptyDay, todayStr)
      ? nextEmptyDay
      : !isPastDate(sourceDate, todayStr)
        ? sourceDate
        : todayStr;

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
    <Card className="p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-ink-strong dark:text-[#F7EEE5]">
            {plannedCount} of 7 days planned.{" "}
            <span className="font-normal text-muted dark:text-[#C9A8AA]">
              {nextEmptyDay && !isPastDate(nextEmptyDay, todayStr)
                ? `Plan ${formatFullWeekday(nextEmptyDay)} to keep your week full.`
                : plannedCount < 7
                  ? "Plan an upcoming day to keep your week full."
                  : "Your entire week is planned!"}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={() => onPlanDay?.(safePlanDate)}>
            <PlusIcon className="h-3.5 w-3.5" />
            Plan this day
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setRepeatOpen((prev) => !prev);
              setFeedback(null);
            }}
          >
            <RepeatIcon className="h-3.5 w-3.5" />
            Repeat this day on...
          </Button>
        </div>
      </div>

      {/* 7 rounded day cards */}
      <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
        {days.map((day) => {
          const isSelected = day.date === selectedDate;
          const isToday = day.date === todayStr;
          const isPast = isPastDate(day.date, todayStr);
          const pct =
            day.taskCount > 0
              ? Math.round((day.doneCount / day.taskCount) * 100)
              : 0;

          return (
            <button
              key={day.date}
              type="button"
              onClick={() => onSelectDay?.(day.date)}
              className={`group flex cursor-pointer flex-col justify-between rounded-xl border p-2.5 text-left transition duration-150 hover:-translate-y-0.5 hover:shadow-sm dark:hover:shadow-none ${
                isPast
                  ? "past-day-hatch border-sky-200/80 bg-sky-50/60 opacity-75 dark:border-[#4A2E3A] dark:bg-[#1E1217]"
                  : isSelected
                    ? "border-brand-600 bg-brand-50/70 ring-1 ring-brand-500 dark:border-[#DDAEAD] dark:bg-[#713B4B] dark:ring-[#DDAEAD]/60"
                    : day.isEmpty
                      ? "border-dashed border-peach-400 bg-peach-50/60 hover:bg-peach-100/70 dark:border-[#DDAEAD]/35 dark:bg-[#28171E]/60 dark:hover:bg-[#33202A]"
                      : "border-sky-200 bg-white/90 hover:border-steel-500 dark:border-[#4A2E3A] dark:bg-[#33202A] dark:hover:border-[#916878]"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-semibold text-ink-strong dark:text-[#F7EEE5]">
                  {formatChipDate(day.date)}
                </span>
                {isToday && (
                  <Badge tone="peach" className="px-1.5 py-0 text-[9px] font-bold">
                    Today
                  </Badge>
                )}
              </div>

              {day.isEmpty ? (
                <p className="mt-2 inline-flex items-center gap-0.5 text-[11px] font-medium text-ink dark:text-[#DDAEAD]">
                  {isPast ? (
                    "Past"
                  ) : (
                    <>
                      <PlusIcon className="h-3 w-3 text-steel-700 dark:text-[#DDAEAD]" />
                      Plan
                    </>
                  )}
                </p>
              ) : (
                <div className="mt-2 space-y-1">
                  <p className={`text-[11px] text-muted ${isSelected ? "dark:text-[#F7EEE5]/85" : "dark:text-[#C9A8AA]"}`}>
                    {day.taskCount} {day.taskCount === 1 ? "task" : "tasks"} ·{" "}
                    {formatHours(day.plannedMinutes)}
                  </p>
                  <ProgressBar value={pct} className="h-1.5" />
                </div>
              )}
            </button>
          );
        })}
      </div>

      {repeatOpen && (
        <form
          onSubmit={handleRepeatSubmit}
          className="mt-4 rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 dark:border-[#4A2E3A] dark:bg-[#33202A]"
        >
          <p className="text-xs font-medium text-ink dark:text-[#C9A8AA]">
            Copy tasks from{" "}
            <span className="font-semibold text-ink-strong dark:text-[#F7EEE5]">
              {sourceDate}
            </span>{" "}
            onto:
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {nextDays.map((date) => {
              const checked = repeatTargets.includes(date);
              return (
                <label
                  key={date}
                  className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                    checked
                      ? "border-brand-600 bg-brand-50 text-brand-800 dark:border-[#DDAEAD] dark:bg-[#713B4B] dark:text-[#F7EEE5]"
                      : "border-sky-300 bg-white text-ink hover:bg-sky-50 dark:border-[#916878] dark:bg-[#28171E] dark:text-[#C9A8AA] dark:hover:bg-[#3E2733] dark:hover:text-[#F7EEE5]"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={repeating}
                    onChange={() => toggleTarget(date)}
                    className="h-3.5 w-3.5 rounded border-sky-300 text-brand-600 accent-[#09A1A1] dark:accent-[#A65F70]"
                  />
                  {formatChipDate(date)}
                </label>
              );
            })}
          </div>
          <div className="mt-3 flex items-center gap-2">
            <Button
              type="submit"
              size="sm"
              loading={repeating}
              disabled={repeatTargets.length === 0}
            >
              {repeating ? "Copying..." : "Repeat selected days"}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={repeating}
              onClick={() => setRepeatOpen(false)}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}

      {feedback && (
        <div
          role="status"
          className={`mt-3 rounded-xl border px-3 py-2 text-xs font-medium ${
            feedback.tone === "error"
              ? "border-coral-300 bg-coral-50 text-coral-900 dark:border-[#7D3A46] dark:bg-[#3A1C23] dark:text-[#FF9E9E]"
              : feedback.tone === "warning"
                ? "border-coral-300 bg-coral-50 text-coral-900 dark:border-[#7A5432] dark:bg-[#3B281B] dark:text-[#FBE0BA]"
                : feedback.tone === "success"
                  ? "border-brand-200 bg-brand-50 text-brand-800 dark:border-[#35695F] dark:bg-[#1B3330] dark:text-[#B8EFE2]"
                  : "border-sky-200 bg-sky-50 text-ink dark:border-[#4A2E3A] dark:bg-[#33202A] dark:text-[#F7EEE5]"
          }`}
        >
          {feedback.message}
        </div>
      )}
    </Card>
  );
}
