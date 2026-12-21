import { useCallback, useEffect, useMemo, useState } from "react";
import { listCategoriesApi } from "../api/categories";
import { listTasksApi } from "../api/tasks";
import CalendarHeader from "../components/planner/CalendarHeader";
import TaskBlock from "../components/planner/TaskBlock";
import WeekGrid from "../components/planner/WeekGrid";
import { parseApiError } from "../utils/errors";
import {
  addDays,
  formatRangeLabel,
  getTodayStr,
  getWeekDates,
  layoutDayTasks,
} from "../utils/time";

function getDefaultView() {
  if (typeof window !== "undefined" && window.innerWidth < 768) {
    return "day";
  }
  return "week";
}

export default function PlannerPage() {
  const todayStr = getTodayStr();
  const [view, setView] = useState(getDefaultView);
  const [anchorDate, setAnchorDate] = useState(todayStr);

  const [tasks, setTasks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const visibleDates = useMemo(() => {
    return view === "week" ? getWeekDates(anchorDate) : [anchorDate];
  }, [view, anchorDate]);

  const rangeFrom = visibleDates[0];
  const rangeTo = visibleDates[visibleDates.length - 1];

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const items = await listTasksApi({ from: rangeFrom, to: rangeTo });
      setTasks(items);
    } catch (err) {
      setError(parseApiError(err, "Failed to load tasks.").message);
    } finally {
      setLoading(false);
    }
  }, [rangeFrom, rangeTo]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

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

  function handlePrev() {
    setAnchorDate((prev) => addDays(prev, view === "week" ? -7 : -1));
  }

  function handleNext() {
    setAnchorDate((prev) => addDays(prev, view === "week" ? 7 : 1));
  }

  function handleToday() {
    setAnchorDate(getTodayStr());
  }

  return (
    <main className="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:px-6">
      <CalendarHeader
        label={formatRangeLabel(visibleDates, view)}
        view={view}
        onViewChange={setView}
        onPrev={handlePrev}
        onToday={handleToday}
        onNext={handleNext}
        onNewTask={() => {}}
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
      ) : (
        <WeekGrid
          dates={visibleDates}
          todayStr={todayStr}
          onEmptySlotClick={() => {}}
          renderDayContent={(date) =>
            layoutDayTasks(tasksByDate.get(date) || []).map((layout) => (
              <TaskBlock key={layout.task.id} layout={layout} />
            ))
          }
        />
      )}

      {/* Keep unused state referenced in upcoming commits */}
      <span className="hidden" data-categories-count={categories.length} />
    </main>
  );
}
