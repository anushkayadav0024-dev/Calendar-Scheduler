import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { DateTime } from "luxon";
import { getPlannerOverviewApi } from "../api/planner";
import { getWeekSummaryApi } from "../api/summary";
import { listTasksApi, updateTaskApi } from "../api/tasks";
import SevenDayStrip from "../components/planner/SevenDayStrip";
import UnfinishedCard from "../components/planner/UnfinishedCard";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ProgressRing,
  Skeleton,
} from "../components/ui";
import {
  ChartIcon,
  CheckIcon,
  ClockIcon,
  RepeatIcon,
} from "../components/ui/Icons";
import { useAuth } from "../hooks/useAuth";
import { parseApiError } from "../utils/errors";
import {
  formatDuration,
  getCurrentMinutes,
  getTodayStr,
  isFutureDate,
  timeToMinutes,
} from "../utils/time";

function getGreeting(timezone) {
  const hour = DateTime.now().setZone(timezone || "UTC").hour;
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function formatCountdown(task, nowMinutes) {
  const start = timeToMinutes(task.startTime);
  const end = timeToMinutes(task.endTime);
  if (nowMinutes >= start && nowMinutes < end) {
    return `In progress · ${end - nowMinutes}m left`;
  }
  const diff = start - nowMinutes;
  if (diff <= 0) return "Scheduled earlier today";
  if (diff < 60) return `Starts in ${diff}m`;
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  return m > 0 ? `Starts in ${h}h ${m}m` : `Starts in ${h}h`;
}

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

  const nowMinutes = getCurrentMinutes(timezone);
  const nextUpTask =
    tasks.find(
      (t) => t.status === "PENDING" && timeToMinutes(t.endTime) > nowMinutes
    ) ||
    tasks.find((t) => t.status === "PENDING") ||
    null;

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {/* Greeting hero with ProgressRing */}
      <Card className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="min-w-0 flex-1">
            <Badge tone="peach">{todayLabel}</Badge>
            <h1 className="mt-2.5 text-2xl font-semibold text-ink-strong sm:text-3xl dark:text-[#F7EEE5]">
              {getGreeting(timezone)}, {user?.name?.split(" ")[0] || "there"}
            </h1>
            <p className="mt-1 text-sm text-muted dark:text-[#C9A8AA]">
              {totalCount === 0
                ? "Your day is open. Add a study block to get moving."
                : `${doneCount} of ${totalCount} ${
                    totalCount === 1 ? "task" : "tasks"
                  } completed today.`}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link to="/planner">
                <Button>Open Planner</Button>
              </Link>
              <Link to="/summary">
                <Button variant="secondary">
                  <ChartIcon className="h-4 w-4" />
                  Weekly Summary
                </Button>
              </Link>
            </div>
          </div>

          <div className="flex flex-col items-center">
            <ProgressRing value={progressPct} size={104} stroke={10} />
            <span className="mt-2 text-xs font-medium text-muted dark:text-[#C9A8AA]">
              Today&apos;s goal
            </span>
          </div>
        </div>
      </Card>

      {/* Highlighted Next Up + This Week */}
      <div className="grid gap-4 md:grid-cols-2">
        {nextUpTask ? (
          <Card className="border-peach-300 bg-peach-50/85 p-5 transition hover:-translate-y-0.5 hover:shadow-(--shadow-lift) dark:border-[#7A5432] dark:bg-[#3B281B]/75 dark:hover:bg-[#463022] dark:hover:shadow-none">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Badge tone="peach">Next up</Badge>
                <h2 className="mt-2 truncate font-display text-lg font-semibold text-ink-strong dark:text-[#F7EEE5]">
                  {nextUpTask.title}
                </h2>
                <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-ink dark:text-[#FBE0BA]">
                  <ClockIcon className="h-3.5 w-3.5 text-steel-700 dark:text-[#F2B66D]" />
                  {nextUpTask.startTime}–{nextUpTask.endTime} ·{" "}
                  {formatCountdown(nextUpTask, nowMinutes)}
                </p>
              </div>
              <Button
                size="sm"
                loading={togglingId === nextUpTask.id}
                onClick={() => handleToggleDone(nextUpTask)}
              >
                <CheckIcon className="h-3.5 w-3.5" />
                Done
              </Button>
            </div>
          </Card>
        ) : (
          <Card className="flex items-center justify-between gap-3 p-5">
            <div>
              <Badge tone="brand">All clear</Badge>
              <p className="mt-2 font-display text-base font-semibold text-ink-strong dark:text-[#F7EEE5]">
                No pending tasks left today
              </p>
              <p className="text-xs text-muted dark:text-[#C9A8AA]">
                Plan tomorrow or enjoy your break.
              </p>
            </div>
          </Card>
        )}

        {weekSummary ? (
          <Link to="/summary" className="block">
            <Card className="flex h-full items-center justify-between gap-4 p-5 transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-(--shadow-lift) dark:hover:border-[#DDAEAD]/50 dark:hover:bg-[#33202A] dark:hover:shadow-none">
              <div>
                <Badge tone="sky">This week</Badge>
                <p className="mt-2 font-display text-lg font-semibold text-ink-strong dark:text-[#F7EEE5]">
                  {formatDuration(weekSummary.totals.doneMinutes)} done
                </p>
                <p className="text-xs text-muted dark:text-[#C9A8AA]">
                  of {formatDuration(weekSummary.totals.plannedMinutes)} planned
                </p>
              </div>
              <div className="text-right">
                <p className="font-display text-2xl font-bold text-brand-700 dark:text-[#6FCDB8]">
                  {weekSummary.totals.completionPct}%
                </p>
                <p className="text-xs font-medium text-steel-700 dark:text-[#DDAEAD]">
                  View summary →
                </p>
              </div>
            </Card>
          </Link>
        ) : (
          <Card className="p-5">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="mt-3 h-7 w-40" />
          </Card>
        )}
      </div>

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
          className="flex items-center justify-between gap-4 rounded-2xl border border-coral-300 bg-coral-50 px-4 py-3 text-sm text-coral-900 dark:border-[#7D3A46] dark:bg-[#3A1C23] dark:text-[#FF9E9E]"
        >
          <span>{error}</span>
          <Button variant="dangerOutline" size="sm" onClick={loadDashboard}>
            Retry
          </Button>
        </div>
      )}

      {loading ? (
        <Card className="space-y-3 p-6">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </Card>
      ) : tasks.length === 0 ? (
        <EmptyState
          title="Nothing scheduled for today"
          description="Plan your study blocks on the calendar to track them here."
          action={
            <Link to="/planner">
              <Button>Go to Planner</Button>
            </Link>
          }
        />
      ) : (
        <Card solid className="overflow-hidden">
          <div className="border-b border-sky-100 px-6 py-4 dark:border-[#4A2E3A]/65">
            <h2 className="font-display text-base font-semibold text-ink-strong dark:text-[#F7EEE5]">
              Today&apos;s Tasks
            </h2>
          </div>

          <ul className="divide-y divide-sky-100 dark:divide-[#4A2E3A]/50">
            {tasks.map((task) => {
              const isDone = task.status === "DONE";
              const isSkipped = task.status === "SKIPPED";
              const isFuture = isFutureDate(task.date, todayStr);
              const isNextUp = nextUpTask?.id === task.id;
              const color = task.category?.color || "#A65F70";

              return (
                <li
                  key={task.id}
                  className={`flex items-center gap-3 px-6 py-4 transition ${
                    isNextUp
                      ? "border-l-4 border-l-brand-600 bg-brand-50/40 dark:border-l-[#F2B66D] dark:bg-[#F2B66D]/[0.08]"
                      : "hover:bg-sky-50/60 dark:hover:bg-[#33202A]"
                  } ${isDone || isSkipped ? "opacity-70" : ""}`}
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={isDone}
                    disabled={togglingId === task.id || isFuture}
                    title={
                      isFuture
                        ? "You can mark this done on the day"
                        : undefined
                    }
                    onClick={() => handleToggleDone(task)}
                    aria-label={
                      isFuture
                        ? "You can mark this done on the day"
                        : `Mark ${task.title} as ${isDone ? "pending" : "done"}`
                    }
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                      isFuture
                        ? "cursor-not-allowed border-sky-300 bg-sky-50 text-transparent opacity-55 dark:border-[#5D3F4C] dark:bg-[#28171E]"
                        : isDone
                          ? "check-pop border-brand-600 bg-brand-600 text-white dark:border-[#6FCDB8] dark:bg-[#6FCDB8] dark:text-[#1E1217]"
                          : "cursor-pointer border-steel-500/70 bg-white text-transparent hover:border-brand-600 dark:border-[#916878] dark:bg-[#33202A] dark:hover:border-[#6FCDB8]"
                    }`}
                  >
                    <CheckIcon className="h-3 w-3" />
                  </button>

                  <span className="w-28 shrink-0 text-xs font-medium tabular-nums text-muted dark:text-[#C9A8AA]">
                    {task.startTime}–{task.endTime}
                  </span>

                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/10 dark:border-white/20"
                      style={{ backgroundColor: color }}
                      aria-hidden="true"
                    />
                    <span
                      className={`flex min-w-0 items-center gap-1 truncate text-sm font-medium ${
                        isDone
                          ? "text-ink-strong line-through decoration-muted/70 dark:text-[#C9A8AA] dark:decoration-[#C9A8AA]/80"
                          : "text-ink-strong dark:text-[#F7EEE5]"
                      }`}
                    >
                      {task.recurrenceId && (
                        <RepeatIcon
                          className="h-3.5 w-3.5 shrink-0 text-brand-700 dark:text-[#DDAEAD]"
                          aria-label="Recurring task"
                        />
                      )}
                      <span className="truncate">{task.title}</span>
                    </span>
                    {task.category && (
                      <Badge tone="sky" className="hidden sm:inline-flex">
                        {task.category.name}
                      </Badge>
                    )}
                  </div>

                  {isNextUp && <Badge tone="peach">Next up</Badge>}
                  {isSkipped && <Badge tone="neutral">Skipped</Badge>}
                  {isDone && <Badge tone="sage">Done</Badge>}
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </main>
  );
}
