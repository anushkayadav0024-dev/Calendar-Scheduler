import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { DateTime } from "luxon";
import { getWeekSummaryApi } from "../api/summary";
import { useAuth } from "../hooks/useAuth";
import { parseApiError } from "../utils/errors";
import {
  addDays,
  formatDuration,
  getTodayStr,
  getWeekStart,
} from "../utils/time";

function formatWeekLabel(weekStart, weekEnd) {
  const start = DateTime.fromISO(weekStart);
  const end = DateTime.fromISO(weekEnd);
  if (start.year !== end.year) {
    return `${start.toFormat("LLL d, yyyy")} – ${end.toFormat("LLL d, yyyy")}`;
  }
  return `${start.toFormat("LLL d")} – ${end.toFormat("LLL d, yyyy")}`;
}

export default function SummaryPage() {
  const { user } = useAuth();
  const todayStr = getTodayStr(user?.timezone);
  const thisWeekStart = getWeekStart(todayStr);

  const [weekStart, setWeekStart] = useState(thisWeekStart);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getWeekSummaryApi(weekStart);
      setSummary(data);
    } catch (err) {
      setError(parseApiError(err, "Failed to load weekly summary.").message);
    } finally {
      setLoading(false);
    }
  }, [weekStart]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const pctDiff = summary
    ? summary.totals.completionPct - summary.previousWeek.completionPct
    : 0;
  const maxDayPlanned = summary
    ? Math.max(...summary.byDay.map((d) => d.plannedMinutes), 60)
    : 60;

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Weekly Summary
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {summary
              ? formatWeekLabel(summary.weekStart, summary.weekEnd)
              : formatWeekLabel(weekStart, addDays(weekStart, 6))}
          </p>
        </div>

        <div className="inline-flex overflow-hidden rounded-md border border-slate-300 bg-white">
          <button
            type="button"
            onClick={() => setWeekStart((prev) => addDays(prev, -7))}
            className="border-r border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            ← Prev
          </button>
          <button
            type="button"
            onClick={() => setWeekStart(thisWeekStart)}
            className="border-r border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            This week
          </button>
          <button
            type="button"
            onClick={() => setWeekStart((prev) => addDays(prev, 7))}
            className="px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Next →
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={loadSummary}
            className="shrink-0 font-medium underline"
          >
            Retry
          </button>
        </div>
      )}

      {loading && !summary ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Loading weekly summary...
        </div>
      ) : summary &&
        summary.totals.tasksPlanned === 0 &&
        summary.totals.tasksSkipped === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <h2 className="text-base font-semibold text-slate-900">
            No tasks scheduled for this week
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Plan your study blocks in the calendar to track your weekly progress.
          </p>
          <Link
            to={`/planner?date=${weekStart}&view=week`}
            className="mt-4 inline-block rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Go to Planner
          </Link>
        </div>
      ) : (
        summary && (
          <>
            {/* Top KPI cards */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Planned hours
                </p>
                <p className="mt-2 text-2xl font-semibold text-slate-900">
                  {formatDuration(summary.totals.plannedMinutes)}
                </p>
                {summary.totals.tasksSkipped > 0 && (
                  <p className="mt-1 text-xs text-slate-400">
                    {summary.totals.tasksSkipped} skipped excluded
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Done hours
                </p>
                <p className="mt-2 text-2xl font-semibold text-emerald-600">
                  {formatDuration(summary.totals.doneMinutes)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Last week: {formatDuration(summary.previousWeek.doneMinutes)}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Completion
                </p>
                <p className="mt-2 text-2xl font-semibold text-indigo-600">
                  {summary.totals.completionPct}%
                </p>
                <div
                  className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100"
                  role="progressbar"
                  aria-valuenow={summary.totals.completionPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="h-full rounded-full bg-indigo-600 transition-all"
                    style={{ width: `${summary.totals.completionPct}%` }}
                  />
                </div>
                <p
                  className={`mt-1.5 text-xs font-medium ${
                    pctDiff > 0
                      ? "text-emerald-600"
                      : pctDiff < 0
                        ? "text-red-600"
                        : "text-slate-500"
                  }`}
                >
                  {pctDiff > 0 ? `+${pctDiff}%` : `${pctDiff}%`} vs last week
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Tasks done
                </p>
                <p className="mt-2 text-2xl font-semibold text-slate-900">
                  {summary.totals.tasksDone} / {summary.totals.tasksPlanned}
                </p>
                {summary.bestDay && (
                  <p className="mt-1 text-xs text-slate-500">
                    Best day:{" "}
                    <span className="font-medium text-indigo-600">
                      {DateTime.fromISO(summary.bestDay.date).toFormat("ccc d")}
                    </span>{" "}
                    ({formatDuration(summary.bestDay.doneMinutes)})
                  </p>
                )}
              </div>
            </div>

            {/* By day mini bar chart (Mon-Sun) */}
            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-slate-900">
                  By day
                </h2>
                <div className="flex items-center gap-4 text-xs text-slate-500">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-indigo-100" />
                    Planned
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-indigo-600" />
                    Done
                  </span>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-7 gap-2 sm:gap-4">
                {summary.byDay.map((day) => {
                  const isBest = summary.bestDay?.date === day.date;
                  const plannedPct = Math.round(
                    (day.plannedMinutes / maxDayPlanned) * 100
                  );
                  const donePct = Math.round(
                    (day.doneMinutes / maxDayPlanned) * 100
                  );
                  const dt = DateTime.fromISO(day.date);

                  return (
                    <div
                      key={day.date}
                      className={`flex flex-col items-center rounded-lg p-2 ${
                        isBest ? "bg-indigo-50/70 ring-1 ring-indigo-200" : ""
                      }`}
                    >
                      <div className="relative flex h-36 w-full max-w-[44px] items-end justify-center overflow-hidden rounded-md bg-slate-50">
                        <div
                          className="absolute inset-x-0 bottom-0 rounded-md bg-indigo-100 transition-all"
                          style={{ height: `${plannedPct}%` }}
                          title={`Planned: ${formatDuration(day.plannedMinutes)}`}
                        />
                        <div
                          className="absolute inset-x-0 bottom-0 rounded-md bg-indigo-600 transition-all"
                          style={{ height: `${donePct}%` }}
                          title={`Done: ${formatDuration(day.doneMinutes)}`}
                        />
                      </div>

                      <p className="mt-2 text-xs font-semibold text-slate-800">
                        {dt.toFormat("ccc")}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {formatDuration(day.doneMinutes)}
                      </p>
                      {isBest && (
                        <span className="mt-1 rounded-full bg-indigo-600 px-1.5 py-0.5 text-[9px] font-semibold text-white">
                          Best
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* By category breakdown */}
            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">
                By category
              </h2>

              {summary.byCategory.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">
                  No planned categories this week.
                </p>
              ) : (
                <ul className="mt-4 space-y-4">
                  {summary.byCategory.map((cat) => (
                    <li
                      key={cat.categoryId || "uncategorized"}
                      className="space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <span className="flex items-center gap-2 font-medium text-slate-900">
                          <span
                            className="h-3 w-3 shrink-0 rounded-full border border-black/10"
                            style={{ backgroundColor: cat.color }}
                            aria-hidden="true"
                          />
                          {cat.name}
                        </span>
                        <span className="text-xs text-slate-600">
                          {formatDuration(cat.doneMinutes)} /{" "}
                          {formatDuration(cat.plannedMinutes)} ·{" "}
                          <span className="font-semibold text-slate-900">
                            {cat.completionPct}%
                          </span>
                        </span>
                      </div>

                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${cat.completionPct}%`,
                            backgroundColor: cat.color,
                          }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )
      )}
    </main>
  );
}
