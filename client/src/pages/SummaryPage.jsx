import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { DateTime } from "luxon";
import { getWeekSummaryApi } from "../api/summary";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  ProgressBar,
  Skeleton,
} from "../components/ui";
import {
  ChartIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  SparkleIcon,
} from "../components/ui/Icons";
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
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <PageHeader
        title="Weekly Summary"
        subtitle={
          summary
            ? formatWeekLabel(summary.weekStart, summary.weekEnd)
            : formatWeekLabel(weekStart, addDays(weekStart, 6))
        }
        actions={
          <div className="inline-flex overflow-hidden rounded-xl border border-sky-200 bg-white/95 shadow-xs dark:border-[#30525C] dark:bg-[#1A333A] dark:shadow-none">
            <button
              type="button"
              onClick={() => setWeekStart((prev) => addDays(prev, -7))}
              aria-label="Previous week"
              className="flex cursor-pointer items-center border-r border-sky-100 px-2.5 py-2 text-ink hover:bg-sky-50 dark:border-[#ACC0D3]/12 dark:text-[#ACC0D3] dark:hover:bg-[#224550] dark:hover:text-[#F4F1EA]"
            >
              <ChevronLeftIcon className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setWeekStart(thisWeekStart)}
              className="cursor-pointer border-r border-sky-100 px-3 py-1.5 text-sm font-medium text-ink hover:bg-peach-50 dark:border-[#ACC0D3]/12 dark:text-[#F4F1EA] dark:hover:bg-[#F6C992]/12 dark:hover:text-[#FBE2BF]"
            >
              This week
            </button>
            <button
              type="button"
              onClick={() => setWeekStart((prev) => addDays(prev, 7))}
              aria-label="Next week"
              className="flex cursor-pointer items-center px-2.5 py-2 text-ink hover:bg-sky-50 dark:text-[#ACC0D3] dark:hover:bg-[#224550] dark:hover:text-[#F4F1EA]"
            >
              <ChevronRightIcon className="h-4 w-4" />
            </button>
          </div>
        }
      />

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-4 rounded-2xl border border-coral-300 bg-coral-50 px-4 py-3 text-sm text-coral-900 dark:border-[#7A3948] dark:bg-[#3D1F29] dark:text-[#FF9CAB]"
        >
          <span>{error}</span>
          <Button variant="dangerOutline" size="sm" onClick={loadSummary}>
            Retry
          </Button>
        </div>
      )}

      {loading && !summary ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Card key={i} className="space-y-2 p-5">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-8 w-24" />
              </Card>
            ))}
          </div>
          <Card className="p-6">
            <Skeleton className="h-44 w-full" />
          </Card>
        </div>
      ) : summary &&
        summary.totals.tasksPlanned === 0 &&
        summary.totals.tasksSkipped === 0 ? (
        <EmptyState
          title="No tasks scheduled for this week"
          description="Plan your study blocks in the calendar to track your weekly progress."
          action={
            <Link to={`/planner?date=${weekStart}&view=week`}>
              <Button>Go to Planner</Button>
            </Link>
          }
        />
      ) : (
        summary && (
          <>
            {/* Top stat cards */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card className="p-5 transition hover:-translate-y-0.5 hover:shadow-(--shadow-lift) dark:hover:bg-[#224550] dark:hover:shadow-none">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted dark:text-[#ACC0D3]">
                    Planned
                  </p>
                  <span className="rounded-lg bg-sky-100 p-1.5 text-steel-700 dark:bg-[#1F3947] dark:text-[#ACC0D3]">
                    <ClockIcon className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2 font-display text-2xl font-semibold text-ink-strong dark:text-[#F4F1EA]">
                  {formatDuration(summary.totals.plannedMinutes)}
                </p>
                {summary.totals.tasksSkipped > 0 && (
                  <p className="mt-1 text-xs text-muted dark:text-[#ACC0D3]">
                    {summary.totals.tasksSkipped} skipped excluded
                  </p>
                )}
              </Card>

              <Card className="p-5 transition hover:-translate-y-0.5 hover:shadow-(--shadow-lift) dark:hover:bg-[#224550] dark:hover:shadow-none">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted dark:text-[#ACC0D3]">
                    Completed
                  </p>
                  <span className="rounded-lg bg-brand-50 p-1.5 text-brand-700 dark:bg-[#09A1A1]/20 dark:text-[#8FE3E3]">
                    <CheckIcon className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2 font-display text-2xl font-semibold text-brand-700 dark:text-[#8FE3E3]">
                  {formatDuration(summary.totals.doneMinutes)}
                </p>
                <p className="mt-1 text-xs text-muted dark:text-[#ACC0D3]">
                  Last week: {formatDuration(summary.previousWeek.doneMinutes)}
                </p>
              </Card>

              <Card className="p-5 transition hover:-translate-y-0.5 hover:shadow-(--shadow-lift) dark:hover:bg-[#224550] dark:hover:shadow-none">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted dark:text-[#ACC0D3]">
                    Completion
                  </p>
                  <span className="rounded-lg bg-rose-50 p-1.5 text-rose-600 dark:bg-[#342934] dark:text-[#E5BAC6]">
                    <ChartIcon className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2 font-display text-2xl font-semibold text-ink-strong dark:text-[#F4F1EA]">
                  {summary.totals.completionPct}%
                </p>
                <ProgressBar
                  value={summary.totals.completionPct}
                  className="mt-2"
                />
                <Badge
                  tone={pctDiff > 0 ? "brand" : pctDiff < 0 ? "coral" : "sky"}
                  className="mt-2.5"
                >
                  {pctDiff > 0 ? `+${pctDiff}%` : `${pctDiff}%`} vs last week
                </Badge>
              </Card>

              <Card className="p-5 transition hover:-translate-y-0.5 hover:shadow-(--shadow-lift) dark:hover:bg-[#224550] dark:hover:shadow-none">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted dark:text-[#ACC0D3]">
                    Tasks done
                  </p>
                  <span className="rounded-lg bg-peach-100 p-1.5 text-ink-strong dark:bg-[#332F25] dark:text-[#F6C992]">
                    <SparkleIcon className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2 font-display text-2xl font-semibold text-ink-strong dark:text-[#F4F1EA]">
                  {summary.totals.tasksDone} / {summary.totals.tasksPlanned}
                </p>
                {summary.bestDay && (
                  <p className="mt-1 text-xs text-muted dark:text-[#ACC0D3]">
                    Best:{" "}
                    <span className="font-semibold text-ink-strong dark:text-[#FBE2BF]">
                      {DateTime.fromISO(summary.bestDay.date).toFormat("ccc d")}
                    </span>{" "}
                    ({formatDuration(summary.bestDay.doneMinutes)})
                  </p>
                )}
              </Card>
            </div>

            {/* By day mini bar chart */}
            <Card className="p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-ink-strong dark:text-[#F4F1EA]">
                  By day
                </h2>
                <div className="flex items-center gap-4 text-xs text-muted dark:text-[#ACC0D3]">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-sky-200 dark:bg-[#5484A4]/35" />
                    Planned
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-brand-600 dark:bg-[#09A1A1]" />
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
                      className={`flex flex-col items-center rounded-xl p-2 transition ${
                        isBest
                          ? "bg-peach-50/90 ring-1 ring-peach-300 dark:bg-[#F6C992]/10 dark:ring-[#F6C992]/45"
                          : ""
                      }`}
                    >
                      <div className="relative flex h-36 w-full max-w-[44px] items-end justify-center overflow-hidden rounded-lg bg-sky-50 dark:bg-[#224550]">
                        <div
                          className="absolute inset-x-0 bottom-0 rounded-lg bg-sky-200 transition-all duration-700 ease-out dark:bg-[#5484A4]/35"
                          style={{ height: `${plannedPct}%` }}
                          title={`Planned: ${formatDuration(day.plannedMinutes)}`}
                        />
                        <div
                          className="absolute inset-x-0 bottom-0 rounded-lg bg-brand-600 transition-all duration-700 ease-out dark:bg-[#09A1A1]"
                          style={{ height: `${donePct}%` }}
                          title={`Done: ${formatDuration(day.doneMinutes)}`}
                        />
                      </div>

                      <p className="mt-2 text-xs font-semibold text-ink-strong dark:text-[#F4F1EA]">
                        {dt.toFormat("ccc")}
                      </p>
                      <p className="text-[11px] tabular-nums text-muted dark:text-[#ACC0D3]">
                        {formatDuration(day.doneMinutes)}
                      </p>
                      {isBest && (
                        <Badge tone="peach" className="mt-1 px-1.5 py-0 text-[9px]">
                          Best
                        </Badge>
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>

            {/* By category */}
            <Card className="p-6">
              <h2 className="font-display text-base font-semibold text-ink-strong dark:text-[#F4F1EA]">
                By category
              </h2>

              {summary.byCategory.length === 0 ? (
                <p className="mt-3 text-sm text-muted dark:text-[#ACC0D3]">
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
                        <span className="flex items-center gap-2 font-medium text-ink-strong dark:text-[#F4F1EA]">
                          <span
                            className="h-3 w-3 shrink-0 rounded-full border border-black/10 dark:border-white/20"
                            style={{ backgroundColor: cat.color }}
                            aria-hidden="true"
                          />
                          {cat.name}
                        </span>
                        <span className="text-xs tabular-nums text-muted dark:text-[#ACC0D3]">
                          {formatDuration(cat.doneMinutes)} /{" "}
                          {formatDuration(cat.plannedMinutes)} ·{" "}
                          <span className="font-semibold text-ink-strong dark:text-[#F4F1EA]">
                            {cat.completionPct}%
                          </span>
                        </span>
                      </div>

                      <ProgressBar
                        value={cat.completionPct}
                        color={cat.color || "#D396A6"}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </>
        )
      )}
    </main>
  );
}
