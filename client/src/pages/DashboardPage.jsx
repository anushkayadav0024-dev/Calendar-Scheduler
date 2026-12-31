import { useCallback, useEffect, useRef, useState } from "react";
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
  Toast,
} from "../components/ui";
import {
  ChartIcon,
  CheckIcon,
  ClockIcon,
  RepeatIcon,
} from "../components/ui/Icons";
import { useAuth } from "../hooks/useAuth";
import { useNowClock } from "../hooks/useNowClock";
import { parseApiError } from "../utils/errors";
import {
  checkCanMarkDone,
  formatDuration,
  getTodayStr,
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
  const now = useNowClock(timezone);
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
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((message, tone = "error") => {
    setToast({ message, tone });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 4000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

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
    const isDone = task.status === "DONE";
    if (!isDone) {
      const doneCheck = checkCanMarkDone(task, now, timezone);
      if (!doneCheck.allowed) {
        showToast(doneCheck.reason, "warning");
        return;
      }
    }
    const nextStatus = isDone ? "PENDING" : "DONE";
    setTogglingId(task.id);
    setError("");
    try {
      await updateTaskApi(task.id, { status: nextStatus });
      await loadDashboard();
    } catch (err) {
      const msg = parseApiError(err, "Could not update task status.").message;
      setError(msg);
      showToast(msg, "error");
    } finally {
      setTogglingId(null);
    }
  }

  const totalCount = tasks.length;
  const doneCount = tasks.filter((t) => t.status === "DONE").length;
  const progressPct =
    totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const nowMinutes = now.hour * 60 + now.minute;
  const nextUpTask =
    tasks.find(
      (t) => t.status === "PENDING" && timeToMinutes(t.endTime) > nowMinutes
    ) ||
    tasks.find((t) => t.status === "PENDING") ||
    null;
  const nextUpDoneCheck = nextUpTask
    ? checkCanMarkDone(nextUpTask, now, timezone)
    : { allowed: false, reason: null };

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {/* Greeting hero with ProgressRing */}
      <Card className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="min-w-0 flex-1">
            <Badge tone="peach">{todayLabel}</Badge>
            <h1 className="mt-2.5 text-2xl font-semibold text-ink-strong sm:text-3xl dark:text-[#F4F1EA]">
              {getGreeting(timezone)}, {user?.name?.split(" ")[0] || "there"}
            </h1>
            <p className="mt-1 text-sm text-muted dark:text-[#ACC0D3]">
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
            <span className="mt-2 text-xs font-medium text-muted dark:text-[#ACC0D3]">
              Today&apos;s goal
            </span>
          </div>
        </div>
      </Card>

      {/* Highlighted Next Up + This Week */}
      <div className="grid gap-4 md:grid-cols-2">
        {nextUpTask ? (
          <Card className="border-peach-300 bg-peach-50/85 p-5 transition hover:-translate-y-0.5 hover:shadow-(--shadow-lift) dark:border-[#7A6141] dark:bg-[#332F25]/75 dark:hover:bg-[#3D372B] dark:hover:shadow-none">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Badge tone="peach">Next up</Badge>
                <h2 className="mt-2 truncate font-display text-lg font-semibold text-ink-strong dark:text-[#F4F1EA]">
                  {nextUpTask.title}
                </h2>
                <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-ink dark:text-[#FBE2BF]">
                  <ClockIcon className="h-3.5 w-3.5 text-steel-700 dark:text-[#F6C992]" />
                  {nextUpTask.startTime}–{nextUpTask.endTime} ·{" "}
                  {formatCountdown(nextUpTask, nowMinutes)}
                </p>
              </div>
              <Button
                size="sm"
                loading={togglingId === nextUpTask.id}
                disabled={!nextUpDoneCheck.allowed}
                title={!nextUpDoneCheck.allowed ? nextUpDoneCheck.reason : undefined}
                aria-label={
                  !nextUpDoneCheck.allowed
                    ? nextUpDoneCheck.reason
                    : `Mark ${nextUpTask.title} as done`
                }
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
              <p className="mt-2 font-display text-base font-semibold text-ink-strong dark:text-[#F4F1EA]">
                No pending tasks left today
              </p>
              <p className="text-xs text-muted dark:text-[#ACC0D3]">
                Plan tomorrow or enjoy your break.
              </p>
            </div>
          </Card>
        )}

        {weekSummary ? (
          <Link to="/summary" className="block">
            <Card className="flex h-full items-center justify-between gap-4 p-5 transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-(--shadow-lift) dark:hover:border-[#5484A4] dark:hover:bg-[#224550] dark:hover:shadow-none">
              <div>
                <Badge tone="sky">This week</Badge>
                <p className="mt-2 font-display text-lg font-semibold text-ink-strong dark:text-[#F4F1EA]">
                  {formatDuration(weekSummary.totals.doneMinutes)} done
                </p>
                <p className="text-xs text-muted dark:text-[#ACC0D3]">
                  of {formatDuration(weekSummary.totals.plannedMinutes)} planned
                </p>
              </div>
              <div className="text-right">
                <p className="font-display text-2xl font-bold text-brand-700 dark:text-[#8FE3E3]">
                  {weekSummary.totals.completionPct}%
                </p>
                <p className="text-xs font-medium text-steel-700 dark:text-[#8FE3E3]">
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
          className="flex items-center justify-between gap-4 rounded-2xl border border-coral-300 bg-coral-50 px-4 py-3 text-sm text-coral-900 dark:border-[#7A3948] dark:bg-[#3D1F29] dark:text-[#FF9CAB]"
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
          <div className="border-b border-sky-100 px-6 py-4 dark:border-[#ACC0D3]/12">
            <h2 className="font-display text-base font-semibold text-ink-strong dark:text-[#F4F1EA]">
              Today&apos;s Tasks
            </h2>
          </div>

          <ul className="divide-y divide-sky-100 dark:divide-[#ACC0D3]/12">
            {tasks.map((task) => {
              const isDone = task.status === "DONE";
              const isSkipped = task.status === "SKIPPED";
              const doneCheck = checkCanMarkDone(task, now, timezone);
              const blocked = !isDone && !doneCheck.allowed;
              const isNextUp = nextUpTask?.id === task.id;
              const color = task.category?.color || "#09A1A1";

              return (
                <li
                  key={task.id}
                  className={`flex items-center gap-3 px-6 py-4 transition ${
                    isNextUp
                      ? "border-l-4 border-l-brand-600 bg-brand-50/40 dark:border-l-[#F6C992] dark:bg-[#F6C992]/[0.08]"
                      : "hover:bg-sky-50/60 dark:hover:bg-[#224550]"
                  } ${isDone || isSkipped ? "opacity-70" : ""}`}
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={isDone}
                    disabled={togglingId === task.id || blocked}
                    title={blocked ? doneCheck.reason : undefined}
                    onClick={() => handleToggleDone(task)}
                    aria-label={
                      blocked
                        ? doneCheck.reason
                        : `Mark ${task.title} as ${isDone ? "pending" : "done"}`
                    }
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                      blocked
                        ? "cursor-not-allowed border-sky-300 bg-sky-50 text-transparent opacity-55 dark:border-[#30525C] dark:bg-[#1A333A]"
                        : isDone
                          ? "check-pop border-brand-600 bg-brand-600 text-white dark:border-[#09A1A1] dark:bg-[#09A1A1] dark:text-[#0B1F24]"
                          : "cursor-pointer border-steel-500/70 bg-white text-transparent hover:border-brand-600 dark:border-[#628490] dark:bg-[#224550] dark:hover:border-[#09A1A1]"
                    }`}
                  >
                    <CheckIcon className="h-3 w-3" />
                  </button>

                  <span className="w-28 shrink-0 text-xs font-medium tabular-nums text-muted dark:text-[#ACC0D3]">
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
                          ? "text-ink-strong line-through decoration-muted/70 dark:text-[#ACC0D3] dark:decoration-[#ACC0D3]/80"
                          : "text-ink-strong dark:text-[#F4F1EA]"
                      }`}
                    >
                      {task.recurrenceId && (
                        <RepeatIcon
                          className="h-3.5 w-3.5 shrink-0 text-brand-700 dark:text-[#8FE3E3]"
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
                  {isDone && <Badge tone="brand">Done</Badge>}
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {toast && (
        <Toast
          message={toast.message}
          tone={toast.tone}
          onDismiss={() => setToast(null)}
        />
      )}
    </main>
  );
}
