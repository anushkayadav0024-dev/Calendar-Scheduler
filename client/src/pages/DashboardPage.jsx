import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { DateTime } from "luxon";
import { getPlannerOverviewApi } from "../api/planner";
import { getWeekSummaryApi } from "../api/summary";
import { listTasksApi, updateTaskApi } from "../api/tasks";
import SevenDayStrip from "../components/planner/SevenDayStrip";
import UnfinishedCard from "../components/planner/UnfinishedCard";
import { useAuth } from "../hooks/useAuth";
import { parseApiError } from "../utils/errors";
import {
  formatDuration,
  getCurrentMinutes,
  getTodayStr,
  isFutureDate,
  timeToMinutes,
} from "../utils/time";

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const timezone = user?.timezone;
  const todayStr = getTodayStr(timezone);
  const todayLabel = DateTime.fromISO(todayStr).toFormat("cccc, LLL d, yyyy");

  const [tasks, setTasks] = useState([]);
  const [overview, setOverview] = useState(null);
  const [weekSummary, setWeekSummary] = useState(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [togglingId, setTogglingId] = useState(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setOverviewLoading(true);
    setError("");
    setOverviewError("");
    const [tasksRes, overviewRes, summaryRes] = await Promise.allSettled([
      listTasksApi({ from: todayStr, to: todayStr }),
      getPlannerOverviewApi(todayStr),
      getWeekSummaryApi(todayStr),
    ]);
    if (tasksRes.status === "fulfilled") {
      setTasks(tasksRes.value);
    } else {
      setError(
        parseApiError(tasksRes.reason, "Could not load today's tasks.").message
      );
    }
    if (overviewRes.status === "fulfilled") {
      setOverview(overviewRes.value);
    } else {
      setOverviewError(
        parseApiError(overviewRes.reason, "Could not load 7-day plan.").message
      );
    }
    if (summaryRes.status === "fulfilled") {
      setWeekSummary(summaryRes.value);
    }
    setLoading(false);
    setOverviewLoading(false);
  }, [todayStr]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function handleToggleDone(task) {
    if (isFutureDate(task.date, todayStr)) return;
    const nextStatus = task.status === "DONE" ? "PENDING" : "DONE";
    setTogglingId(task.id);
    setError("");
    try {
      await updateTaskApi(task.id, { status: nextStatus });
      await loadDashboard();
    } catch (err) {
      setError(parseApiError(err, "Could not update task status.").message);
    } finally {
      setTogglingId(null);
    }
  }

  const totalCount = tasks.length;
  const doneCount = tasks.filter((t) => t.status === "DONE").length;
  const progressPct =
    totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  // Highlight the first upcoming PENDING task (falls back to first PENDING if overdue)
  const nowMinutes = getCurrentMinutes(timezone);
  const nextUpTask =
    tasks.find(
      (t) => t.status === "PENDING" && timeToMinutes(t.endTime) > nowMinutes
    ) || tasks.find((t) => t.status === "PENDING") || null;

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
              Today
            </p>
            <h1 className="mt-1 text-2xl font-semibold text-slate-900">
              {todayLabel}
            </h1>
            <p className="mt-0.5 text-sm text-slate-600">
              Welcome back, {user?.name}.
            </p>
          </div>

          <Link
            to="/planner"
            className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700"
          >
            Open Planner
          </Link>
        </div>

        <div className="mt-6">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-slate-700">Daily progress</span>
            <span className="text-slate-600">
              {doneCount} / {totalCount} done ({progressPct}%)
            </span>
          </div>
          <div
            className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full rounded-full bg-indigo-600 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {weekSummary && (
        <Link
          to="/summary"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-6 py-4 shadow-sm transition hover:border-indigo-300"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              This week
            </p>
            <p className="mt-0.5 text-sm font-medium text-slate-900">
              {formatDuration(weekSummary.totals.doneMinutes)} done of{" "}
              {formatDuration(weekSummary.totals.plannedMinutes)} planned
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-sm font-semibold text-indigo-700">
              {weekSummary.totals.completionPct}%
            </span>
            <span className="text-xs font-medium text-indigo-600">
              View summary →
            </span>
          </div>
        </Link>
      )}

      <SevenDayStrip
        overview={overview}
        loading={overviewLoading}
        error={overviewError}
        selectedDate={todayStr}
        todayStr={todayStr}
        onSelectDay={(date) => navigate(`/planner?date=${date}&view=day`)}
        onPlanDay={(date) => navigate(`/planner?date=${date}&view=day&new=1`)}
        onRetry={loadDashboard}
        onAfterRepeat={loadDashboard}
      />

      <UnfinishedCard
        groups={overview?.unfinishedFromPast || []}
        onResolved={loadDashboard}
      />

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={loadDashboard}
            className="shrink-0 font-medium underline"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading today&apos;s tasks...
        </div>
      ) : tasks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <h2 className="text-base font-semibold text-slate-900">
            Nothing scheduled for today
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Plan your study blocks on the calendar to see them here.
          </p>
          <Link
            to="/planner"
            className="mt-4 inline-block rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Go to Planner
          </Link>
        </div>
      ) : (
        <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-6 py-4">
            <h2 className="text-base font-semibold text-slate-900">
              Today&apos;s Tasks
            </h2>
          </div>

          <ul className="divide-y divide-slate-100">
            {tasks.map((task) => {
              const isDone = task.status === "DONE";
              const isSkipped = task.status === "SKIPPED";
              const isFuture = isFutureDate(task.date, todayStr);
              const isNextUp = nextUpTask?.id === task.id;
              const color = task.category?.color || "#6366f1";

              return (
                <li
                  key={task.id}
                  className={`flex items-center gap-3 px-6 py-4 transition ${
                    isNextUp
                      ? "border-l-4 border-l-indigo-600 bg-indigo-50/50"
                      : "hover:bg-slate-50"
                  } ${isDone || isSkipped ? "opacity-60" : ""}`}
                >
                  <input
                    type="checkbox"
                    checked={isDone}
                    disabled={togglingId === task.id || isFuture}
                    title={
                      isFuture
                        ? "You can mark this done on the day"
                        : undefined
                    }
                    onChange={() => handleToggleDone(task)}
                    aria-label={
                      isFuture
                        ? "You can mark this done on the day"
                        : `Mark ${task.title} as done`
                    }
                    className={`h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 ${
                      isFuture ? "cursor-not-allowed opacity-50" : ""
                    }`}
                  />

                  <span className="w-28 shrink-0 text-xs font-medium text-slate-500">
                    {task.startTime}–{task.endTime}
                  </span>

                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/10"
                      style={{ backgroundColor: color }}
                      aria-hidden="true"
                    />
                    <span
                      className={`truncate text-sm font-medium text-slate-900 ${
                        isDone ? "line-through" : ""
                      }`}
                    >
                      {task.recurrenceId && (
                        <span
                          className="mr-1 text-xs text-indigo-600"
                          title="Recurring task"
                          aria-label="Recurring"
                        >
                          ↻
                        </span>
                      )}
                      {task.title}
                    </span>
                    {task.category && (
                      <span className="hidden rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 sm:inline">
                        {task.category.name}
                      </span>
                    )}
                  </div>

                  {isNextUp && (
                    <span className="shrink-0 rounded-full bg-indigo-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                      Next up
                    </span>
                  )}
                  {isSkipped && (
                    <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-500">
                      Skipped
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </main>
  );
}
