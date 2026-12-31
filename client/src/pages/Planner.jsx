import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { listCategoriesApi } from "../api/categories";
import { getPlannerOverviewApi } from "../api/planner";
import { listTasksApi, updateTaskApi } from "../api/tasks";
import CalendarHeader from "../components/planner/CalendarHeader";
import DaySidebar from "../components/planner/DaySidebar";
import SevenDayStrip from "../components/planner/SevenDayStrip";
import TaskBlock from "../components/planner/TaskBlock";
import TaskModal from "../components/planner/TaskModal";
import UnfinishedCard from "../components/planner/UnfinishedCard";
import WeekGrid from "../components/planner/WeekGrid";
import { Button, PageHeader, Skeleton, Toast } from "../components/ui";
import { useAuth } from "../hooks/useAuth";
import { useNowClock } from "../hooks/useNowClock";
import { parseApiError } from "../utils/errors";
import {
  addDays,
  checkCanMarkDone,
  formatRangeLabel,
  getRollingWeekDates,
  getTodayStr,
  getWeekDates,
  isPastDate,
  layoutDayTasks,
  timeToMinutes,
} from "../utils/time";

function getDefaultView() {
  if (typeof window !== "undefined" && window.innerWidth < 768) {
    return "day";
  }
  return "rolling";
}

export default function PlannerPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const timezone = user?.timezone;
  const now = useNowClock(timezone);
  const todayStr = getTodayStr(timezone);
  const queryDate = searchParams.get("date");
  const queryView = searchParams.get("view");
  const [view, setView] = useState(() =>
    queryView === "day" || queryView === "week" || queryView === "rolling"
      ? queryView
      : getDefaultView()
  );
  const [anchorDate, setAnchorDate] = useState(() =>
    queryDate && /^\d{4}-\d{2}-\d{2}$/.test(queryDate) ? queryDate : todayStr
  );

  const [tasks, setTasks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [overview, setOverview] = useState(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadedRangeKey, setLoadedRangeKey] = useState("");
  const [error, setError] = useState("");
  const [togglingId, setTogglingId] = useState(null);

  const [highlightedDate, setHighlightedDate] = useState(null);
  const highlightTimerRef = useRef(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [modalInitialValues, setModalInitialValues] = useState(null);

  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((message, tone = "success") => {
    setToast({ message, tone });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 4000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    };
  }, []);

  const visibleDates = useMemo(() => {
    if (view === "rolling") return getRollingWeekDates(anchorDate);
    if (view === "week") return getWeekDates(anchorDate);
    return [anchorDate];
  }, [view, anchorDate]);

  const rangeFrom = visibleDates[0];
  const rangeTo = visibleDates[visibleDates.length - 1];
  const rangeKey = `${rangeFrom}:${rangeTo}`;

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const items = await listTasksApi({ from: rangeFrom, to: rangeTo });
      setTasks(items);
      setLoadedRangeKey(`${rangeFrom}:${rangeTo}`);
    } catch (err) {
      const msg = parseApiError(err, "Failed to load tasks.").message;
      setError(msg);
      showToast(msg, "error");
    } finally {
      setLoading(false);
    }
  }, [rangeFrom, rangeTo, showToast]);

  const overviewDate = view === "rolling" ? anchorDate : todayStr;

  const fetchOverview = useCallback(async () => {
    setOverviewLoading(true);
    setOverviewError("");
    try {
      const data = await getPlannerOverviewApi(overviewDate);
      setOverview(data);
    } catch (err) {
      const msg = parseApiError(err, "Failed to load 7-day plan.").message;
      setOverviewError(msg);
      showToast(msg, "error");
    } finally {
      setOverviewLoading(false);
    }
  }, [overviewDate, showToast]);

  const refreshAll = useCallback(async () => {
    await Promise.all([fetchTasks(), fetchOverview()]);
  }, [fetchTasks, fetchOverview]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  useEffect(() => {
    if (searchParams.get("new") === "1") {
      const targetDate =
        queryDate && /^\d{4}-\d{2}-\d{2}$/.test(queryDate)
          ? queryDate
          : anchorDate;
      setEditingTask(null);
      setModalInitialValues({
        date: targetDate,
        startTime: "09:00",
        endTime: "10:00",
      });
      setModalOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, queryDate, anchorDate]);

  useEffect(() => {
    listCategoriesApi()
      .then(setCategories)
      .catch(() => {
        // Categories are optional on tasks; keep planner usable if this fails
      });
  }, []);

  const tasksByDate = useMemo(() => {
    const grouped = new Map();
    for (const date of visibleDates) {
      grouped.set(date, []);
    }
    for (const task of tasks) {
      if (!grouped.has(task.date)) grouped.set(task.date, []);
      grouped.get(task.date).push(task);
    }
    return grouped;
  }, [tasks, visibleDates]);

  const earliestTaskMin = useMemo(() => {
    if (tasks.length === 0) return null;
    return Math.min(...tasks.map((t) => timeToMinutes(t.startTime)));
  }, [tasks]);

  function handlePrev() {
    setAnchorDate((prev) => addDays(prev, view === "day" ? -1 : -7));
  }

  function handleNext() {
    setAnchorDate((prev) => addDays(prev, view === "day" ? 1 : 7));
  }

  function handleToday() {
    setAnchorDate(getTodayStr(timezone));
  }

  function openNewTaskModal(defaults = {}) {
    const requestedDate = defaults.date || anchorDate;
    const safeDate = isPastDate(requestedDate, todayStr)
      ? todayStr
      : requestedDate;
    setEditingTask(null);
    setModalInitialValues({
      date: safeDate,
      startTime: defaults.startTime || "09:00",
      endTime: defaults.endTime || "10:00",
    });
    setModalOpen(true);
  }

  function handleSelectStripDay(date) {
    if (view === "rolling") {
      setHighlightedDate(date);
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = setTimeout(
        () => setHighlightedDate(null),
        1400
      );
      return;
    }
    setAnchorDate(date);
    if (view === "week") {
      setView("day");
    }
  }

  function openEditTaskModal(task) {
    setEditingTask(task);
    setModalInitialValues(null);
    setModalOpen(true);
  }

  async function handleTaskSaved(result) {
    await refreshAll();
    if (result?.message) {
      showToast(
        result.message,
        (result.conflictsCount || 0) > 0 ? "warning" : "success"
      );
      return;
    }
    const conflictCount = result?.conflicts?.length || 0;
    if (conflictCount > 0) {
      showToast(
        `Saved, overlaps with ${conflictCount} ${
          conflictCount === 1 ? "task" : "tasks"
        }`,
        "warning"
      );
    } else {
      showToast("Task saved", "success");
    }
  }

  async function handleTaskDeleted(_id, customMessage) {
    await refreshAll();
    showToast(customMessage || "Task deleted", "success");
  }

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
      await refreshAll();
    } catch (err) {
      const msg = parseApiError(err, "Failed to update task status.").message;
      setError(msg);
      showToast(msg, "error");
    } finally {
      setTogglingId(null);
    }
  }

  const dayGrid = (
    <WeekGrid
      dates={visibleDates}
      todayStr={todayStr}
      timezone={timezone}
      scrollKey={`${view}:${rangeKey}`}
      highlightedDate={highlightedDate}
      earliestTaskMin={earliestTaskMin}
      readyToScroll={loadedRangeKey === rangeKey}
      onEmptySlotClick={openNewTaskModal}
      renderDayContent={(date) => {
        return layoutDayTasks(tasksByDate.get(date) || []).map((layout) => {
          const doneCheck = checkCanMarkDone(layout.task, now, timezone);
          return (
            <TaskBlock
              key={layout.task.id}
              layout={layout}
              canComplete={doneCheck.allowed}
              disabledReason={doneCheck.reason}
              onClick={openEditTaskModal}
              onToggleDone={handleToggleDone}
              toggling={togglingId === layout.task.id}
            />
          );
        });
      }}
    />
  );

  return (
    <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
      <PageHeader
        title="Planner"
        subtitle="Time-block your study week, repeat habits, and resolve conflicts."
      />

      <SevenDayStrip
        overview={overview}
        loading={overviewLoading}
        error={overviewError}
        selectedDate={view === "day" ? anchorDate : null}
        todayStr={todayStr}
        onSelectDay={handleSelectStripDay}
        onPlanDay={(date) => {
          const safeDate = isPastDate(date, todayStr) ? todayStr : date;
          if (view === "week") {
            setAnchorDate(safeDate);
            setView("day");
          } else if (view === "day") {
            setAnchorDate(safeDate);
          }
          openNewTaskModal({ date: safeDate });
        }}
        onRetry={fetchOverview}
        onAfterRepeat={refreshAll}
      />

      <UnfinishedCard
        groups={overview?.unfinishedFromPast || []}
        onResolved={refreshAll}
      />

      <CalendarHeader
        label={formatRangeLabel(visibleDates, view)}
        view={view}
        onViewChange={setView}
        onPrev={handlePrev}
        onToday={handleToday}
        onNext={handleNext}
        onNewTask={() => openNewTaskModal()}
      />

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-4 rounded-2xl border border-coral-300 bg-coral-50 px-4 py-3 text-sm text-coral-900 dark:border-[#7A3948] dark:bg-[#3D1F29] dark:text-[#FF9CAB]"
        >
          <span>{error}</span>
          <Button variant="dangerOutline" size="sm" onClick={fetchTasks}>
            Retry
          </Button>
        </div>
      )}

      {loading && tasks.length === 0 ? (
        <div className="space-y-3 rounded-2xl border border-sky-200 bg-white/90 p-6 shadow-(--shadow-soft) dark:border-[#30525C] dark:bg-[#1A333A] dark:shadow-none">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-[420px] w-full rounded-xl" />
        </div>
      ) : view === "day" ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          {dayGrid}
          <DaySidebar
            key={anchorDate}
            date={anchorDate}
            todayStr={todayStr}
            now={now}
            timezone={timezone}
            tasks={tasksByDate.get(anchorDate) || []}
            onTaskClick={openEditTaskModal}
            onToggleDone={handleToggleDone}
            togglingId={togglingId}
            onActionComplete={refreshAll}
          />
        </div>
      ) : (
        dayGrid
      )}

      {modalOpen && (
        <TaskModal
          task={editingTask}
          initialValues={modalInitialValues}
          categories={categories}
          todayStr={todayStr}
          now={now}
          timezone={timezone}
          defaultRemindBeforeMin={user?.defaultRemindBeforeMin ?? 10}
          onClose={() => setModalOpen(false)}
          onSaved={handleTaskSaved}
          onDeleted={handleTaskDeleted}
        />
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
