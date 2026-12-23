import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { getAvailabilityWindowsApi } from "../api/availability";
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
import { useAuth } from "../hooks/useAuth";
import { parseApiError } from "../utils/errors";
import {
  addDays,
  formatRangeLabel,
  getTodayStr,
  getWeekDates,
  isFutureDate,
  isOutsideWindows,
  layoutDayTasks,
  timeToMinutes,
} from "../utils/time";

function getDefaultView() {
  if (typeof window !== "undefined" && window.innerWidth < 768) {
    return "day";
  }
  return "week";
}

export default function PlannerPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const timezone = user?.timezone;
  const todayStr = getTodayStr(timezone);
  const queryDate = searchParams.get("date");
  const queryView = searchParams.get("view");
  const [view, setView] = useState(() =>
    queryView === "day" || queryView === "week" ? queryView : getDefaultView()
  );
  const [anchorDate, setAnchorDate] = useState(() =>
    queryDate && /^\d{4}-\d{2}-\d{2}$/.test(queryDate) ? queryDate : todayStr
  );

  const [tasks, setTasks] = useState([]);
  const [windowsByDate, setWindowsByDate] = useState(() => new Map());
  const [categories, setCategories] = useState([]);
  const [overview, setOverview] = useState(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadedRangeKey, setLoadedRangeKey] = useState("");
  const [error, setError] = useState("");
  const [togglingId, setTogglingId] = useState(null);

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
    };
  }, []);

  const visibleDates = useMemo(() => {
    return view === "week" ? getWeekDates(anchorDate) : [anchorDate];
  }, [view, anchorDate]);

  const rangeFrom = visibleDates[0];
  const rangeTo = visibleDates[visibleDates.length - 1];
  const rangeKey = `${rangeFrom}:${rangeTo}`;

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [items, windowDays] = await Promise.all([
        listTasksApi({ from: rangeFrom, to: rangeTo }),
        getAvailabilityWindowsApi({ from: rangeFrom, to: rangeTo }).catch(
          () => []
        ),
      ]);
      setTasks(items);
      const map = new Map();
      for (const entry of windowDays) {
        map.set(entry.date, entry.windows);
      }
      setWindowsByDate(map);
      setLoadedRangeKey(`${rangeFrom}:${rangeTo}`);
    } catch (err) {
      setError(parseApiError(err, "Failed to load tasks.").message);
    } finally {
      setLoading(false);
    }
  }, [rangeFrom, rangeTo]);

  const fetchOverview = useCallback(async () => {
    setOverviewLoading(true);
    setOverviewError("");
    try {
      const data = await getPlannerOverviewApi(todayStr);
      setOverview(data);
    } catch (err) {
      setOverviewError(
        parseApiError(err, "Failed to load 7-day plan.").message
      );
    } finally {
      setOverviewLoading(false);
    }
  }, [todayStr]);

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
    setAnchorDate((prev) => addDays(prev, view === "week" ? -7 : -1));
  }

  function handleNext() {
    setAnchorDate((prev) => addDays(prev, view === "week" ? 7 : 1));
  }

  function handleToday() {
    setAnchorDate(getTodayStr(timezone));
  }

  function openNewTaskModal(defaults = {}) {
    setEditingTask(null);
    setModalInitialValues({
      date: defaults.date || anchorDate,
      startTime: defaults.startTime || "09:00",
      endTime: defaults.endTime || "10:00",
    });
    setModalOpen(true);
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
    const isOutside = Boolean(result?.outsideAvailability);
    const warnings = [];
    if (conflictCount > 0) {
      warnings.push(
        `overlaps with ${conflictCount} ${
          conflictCount === 1 ? "task" : "tasks"
        }`
      );
    }
    if (isOutside) {
      warnings.push("outside your study hours");
    }

    if (warnings.length > 0) {
      showToast(`Saved, ${warnings.join(" & ")}`, "warning");
    } else {
      showToast("Task saved", "success");
    }
  }

  async function handleTaskDeleted(_id, customMessage) {
    await refreshAll();
    showToast(customMessage || "Task deleted", "success");
  }

  async function handleToggleDone(task) {
    if (isFutureDate(task.date, todayStr)) return;
    const nextStatus = task.status === "DONE" ? "PENDING" : "DONE";
    setTogglingId(task.id);
    setError("");
    try {
      await updateTaskApi(task.id, { status: nextStatus });
      await refreshAll();
    } catch (err) {
      setError(parseApiError(err, "Failed to update task status.").message);
    } finally {
      setTogglingId(null);
    }
  }

  const dayGrid = (
    <WeekGrid
      dates={visibleDates}
      todayStr={todayStr}
      timezone={timezone}
      windowsByDate={windowsByDate}
      scrollKey={`${view}:${rangeKey}`}
      earliestTaskMin={earliestTaskMin}
      readyToScroll={loadedRangeKey === rangeKey}
      onEmptySlotClick={openNewTaskModal}
      renderDayContent={(date) => {
        const isFuture = isFutureDate(date, todayStr);
        const dayWindows = windowsByDate.get(date);
        return layoutDayTasks(tasksByDate.get(date) || []).map((layout) => {
          const outside =
            layout.task.status !== "SKIPPED" &&
            Array.isArray(dayWindows) &&
            isOutsideWindows(layout.task, dayWindows);
          return (
            <TaskBlock
              key={layout.task.id}
              layout={layout}
              isFuture={isFuture}
              outsideAvailability={outside}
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
    <main className="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:px-6">
      <SevenDayStrip
        overview={overview}
        loading={overviewLoading}
        error={overviewError}
        selectedDate={view === "day" ? anchorDate : null}
        todayStr={todayStr}
        onSelectDay={(date) => {
          setAnchorDate(date);
          setView("day");
        }}
        onPlanDay={(date) => {
          setAnchorDate(date);
          setView("day");
          openNewTaskModal({ date });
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
          className="flex items-center justify-between gap-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={fetchTasks}
            className="shrink-0 font-medium underline"
          >
            Retry
          </button>
        </div>
      )}

      {loading && tasks.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Loading schedule...
        </div>
      ) : view === "day" ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          {dayGrid}
          <DaySidebar
            key={anchorDate}
            date={anchorDate}
            isFuture={isFutureDate(anchorDate, todayStr)}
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
          windowsByDate={windowsByDate}
          onClose={() => setModalOpen(false)}
          onSaved={handleTaskSaved}
          onDeleted={handleTaskDeleted}
        />
      )}

      {toast && (
        <div
          role="status"
          className={`fixed right-5 bottom-5 z-50 rounded-lg border px-4 py-2.5 text-sm font-medium shadow-lg ${
            toast.tone === "warning"
              ? "border-amber-300 bg-amber-50 text-amber-900"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {toast.message}
        </div>
      )}
    </main>
  );
}
