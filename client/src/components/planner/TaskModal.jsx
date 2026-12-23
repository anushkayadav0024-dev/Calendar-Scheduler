import { useEffect, useRef, useState } from "react";
import { getAvailabilityWindowsApi } from "../../api/availability";
import { suggestSlotsApi } from "../../api/planner";
import {
  createRecurrenceApi,
  deleteRecurrenceApi,
  updateRecurrenceApi,
} from "../../api/recurrences";
import {
  checkConflictApi,
  createTaskApi,
  deleteTaskApi,
  updateTaskApi,
} from "../../api/tasks";
import { parseApiError } from "../../utils/errors";
import {
  isOutsideWindows,
  minutesToTime,
  timeToMinutes,
} from "../../utils/time";

const ISO_DAYS = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 7, label: "Sun" },
];

const REPEAT_OPTIONS = [
  { value: "none", label: "Does not repeat" },
  { value: "daily", label: "Every day" },
  { value: "weekdays", label: "Weekdays (Mon–Fri)" },
  { value: "custom", label: "Custom days" },
];

function parseInitialDays(daysStr) {
  if (!daysStr) return [1, 3, 5];
  const parsed = String(daysStr)
    .split(",")
    .map((v) => Number(v.trim()))
    .filter((n) => n >= 1 && n <= 7);
  return parsed.length > 0 ? parsed : [1, 3, 5];
}

const REMINDER_OPTIONS = [
  { value: 0, label: "No reminder" },
  { value: 5, label: "5 minutes before" },
  { value: 10, label: "10 minutes before" },
  { value: 15, label: "15 minutes before" },
  { value: 30, label: "30 minutes before" },
  { value: 60, label: "1 hour before" },
];

const STATUS_OPTIONS = [
  { value: "PENDING", label: "Pending" },
  { value: "DONE", label: "Done" },
  { value: "SKIPPED", label: "Skipped" },
];

function CategoryDropdown({ categories, value, onChange }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  const selected = categories.find((c) => c.id === value) || null;

  useEffect(() => {
    function handleOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  return (
    <div ref={containerRef} className="relative mt-1">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
      >
        <span className="flex items-center gap-2 truncate">
          {selected ? (
            <>
              <span
                className="h-3 w-3 shrink-0 rounded-full border border-black/10"
                style={{ backgroundColor: selected.color }}
                aria-hidden="true"
              />
              <span>{selected.name}</span>
            </>
          ) : (
            <span className="text-slate-500">No category</span>
          )}
        </span>
        <span className="text-xs text-slate-400">{open ? "▲" : "▼"}</span>
      </button>

      {open && (
        <ul
          role="listbox"
          className="absolute z-40 mt-1 max-h-48 w-full overflow-y-auto rounded-md border border-slate-200 bg-white py-1 text-sm shadow-lg"
        >
          <li>
            <button
              type="button"
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
              className={`flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-slate-50 ${
                !value ? "bg-indigo-50 font-medium text-indigo-700" : "text-slate-600"
              }`}
            >
              <span className="h-3 w-3 shrink-0 rounded-full border border-dashed border-slate-300" />
              No category
            </button>
          </li>
          {categories.map((cat) => (
            <li key={cat.id}>
              <button
                type="button"
                onClick={() => {
                  onChange(cat.id);
                  setOpen(false);
                }}
                className={`flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-indigo-50 ${
                  value === cat.id
                    ? "bg-indigo-50 font-medium text-indigo-700"
                    : "text-slate-700"
                }`}
              >
                <span
                  className="h-3 w-3 shrink-0 rounded-full border border-black/10"
                  style={{ backgroundColor: cat.color }}
                  aria-hidden="true"
                />
                <span className="truncate">{cat.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function TaskModal({
  task,
  initialValues,
  categories,
  todayStr,
  windowsByDate,
  onClose,
  onSaved,
  onDeleted,
}) {
  const isEditing = Boolean(task);
  const isRecurring = Boolean(task?.recurrenceId);

  const [form, setForm] = useState({
    title: task?.title || "",
    categoryId: task?.categoryId || "",
    date: task?.date || initialValues?.date || "",
    startTime: task?.startTime || initialValues?.startTime || "09:00",
    endTime: task?.endTime || initialValues?.endTime || "10:00",
    notes: task?.notes || "",
    remindBeforeMin:
      task?.remindBeforeMin !== undefined ? task.remindBeforeMin : 10,
    status: task?.status || "PENDING",
  });

  // Repeat controls (used when creating, or when editing "This and future tasks")
  const [repeatMode, setRepeatMode] = useState(
    isRecurring ? "custom" : "none"
  );
  const [customDays, setCustomDays] = useState(() =>
    parseInitialDays(task?.recurrence?.daysOfWeek)
  );
  const [endsMode, setEndsMode] = useState(
    task?.recurrence?.endDate ? "on" : "never"
  );
  const [endDate, setEndDate] = useState(task?.recurrence?.endDate || "");
  const [editScope, setEditScope] = useState("single"); // "single" | "future" | "deleteSeries"

  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [conflicts, setConflicts] = useState([]);
  const [checkingConflicts, setCheckingConflicts] = useState(false);

  const [fetchedWindows, setFetchedWindows] = useState(null);
  const [suggestedSlots, setSuggestedSlots] = useState([]);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestError, setSuggestError] = useState("");
  const [suggestChecked, setSuggestChecked] = useState(false);

  // Use windows already fetched for the calendar grid, or fetch for a date outside the visible range
  useEffect(() => {
    if (!form.date || !/^\d{4}-\d{2}-\d{2}$/.test(form.date)) {
      setFetchedWindows(null);
      return undefined;
    }
    if (windowsByDate && windowsByDate.has(form.date)) {
      setFetchedWindows(null);
      return undefined;
    }
    let cancelled = false;
    getAvailabilityWindowsApi({ from: form.date, to: form.date })
      .then((days) => {
        if (!cancelled) {
          setFetchedWindows(days?.[0]?.windows ?? []);
        }
      })
      .catch(() => {
        if (!cancelled) setFetchedWindows(null);
      });
    return () => {
      cancelled = true;
    };
  }, [form.date, windowsByDate]);

  const activeDayWindows =
    windowsByDate && windowsByDate.has(form.date)
      ? windowsByDate.get(form.date)
      : fetchedWindows;

  const isOutsideStudyHours =
    form.status !== "SKIPPED" &&
    /^\d{2}:\d{2}$/.test(form.startTime) &&
    /^\d{2}:\d{2}$/.test(form.endTime) &&
    timeToMinutes(form.endTime) > timeToMinutes(form.startTime) &&
    Array.isArray(activeDayWindows) &&
    isOutsideWindows(
      { startTime: form.startTime, endTime: form.endTime },
      activeDayWindows
    );

  async function handleSuggestTime() {
    const rawDuration =
      timeToMinutes(form.endTime) - timeToMinutes(form.startTime);
    const durationMin =
      rawDuration >= 5 && rawDuration <= 480 ? rawDuration : 60;

    setSuggesting(true);
    setSuggestError("");
    setSuggestChecked(false);
    try {
      const slots = await suggestSlotsApi({
        durationMin,
        fromDate: form.date || todayStr,
        days: 7,
      });
      setSuggestedSlots((slots || []).slice(0, 5));
      setSuggestChecked(true);
    } catch (err) {
      setSuggestError(parseApiError(err, "Could not suggest a time.").message);
    } finally {
      setSuggesting(false);
    }
  }

  function applySuggestedSlot(slot) {
    const rawDuration =
      timeToMinutes(form.endTime) - timeToMinutes(form.startTime);
    const durationMin =
      rawDuration >= 5 && rawDuration <= 480 ? rawDuration : 60;
    const slotStartMin = timeToMinutes(slot.startTime);
    const slotEndMin = timeToMinutes(slot.endTime);
    const chosenEndMin = Math.min(slotStartMin + durationMin, slotEndMin, 23 * 60 + 59);

    setForm((prev) => ({
      ...prev,
      date: slot.date,
      startTime: slot.startTime,
      endTime: minutesToTime(chosenEndMin),
    }));
    setFieldErrors((prev) => ({
      ...prev,
      date: undefined,
      startTime: undefined,
      endTime: undefined,
    }));
    setError("");
  }

  // Debounced live conflict check (400ms) whenever date or times change
  useEffect(() => {
    const validInputs =
      form.date &&
      /^\d{4}-\d{2}-\d{2}$/.test(form.date) &&
      /^\d{2}:\d{2}$/.test(form.startTime) &&
      /^\d{2}:\d{2}$/.test(form.endTime) &&
      timeToMinutes(form.endTime) > timeToMinutes(form.startTime) &&
      form.status !== "SKIPPED";

    if (!validInputs) {
      setConflicts([]);
      setCheckingConflicts(false);
      return undefined;
    }

    let cancelled = false;
    setCheckingConflicts(true);

    const timer = setTimeout(async () => {
      try {
        const found = await checkConflictApi({
          date: form.date,
          startTime: form.startTime,
          endTime: form.endTime,
          excludeTaskId: task?.id,
        });
        if (!cancelled) setConflicts(found);
      } catch {
        if (!cancelled) setConflicts([]);
      } finally {
        if (!cancelled) setCheckingConflicts(false);
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [form.date, form.startTime, form.endTime, form.status, task?.id]);

  const isFutureDate = Boolean(form.date && todayStr && form.date > todayStr);
  const wasDoneMovedToFuture =
    isEditing && task?.status === "DONE" && isFutureDate;

  // If the user moves a DONE task to a future date, automatically reset status to PENDING
  useEffect(() => {
    if (isFutureDate && form.status === "DONE") {
      setForm((prev) => ({ ...prev, status: "PENDING" }));
    }
  }, [isFutureDate, form.status]);

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: name === "remindBeforeMin" ? Number(value) : value,
    }));
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
    setError("");
  }

  function toggleCustomDay(dayNum) {
    setCustomDays((prev) =>
      prev.includes(dayNum)
        ? prev.filter((d) => d !== dayNum)
        : [...prev, dayNum].sort((a, b) => a - b)
    );
  }

  function resolveDaysOfWeek() {
    if (repeatMode === "daily") return [1, 2, 3, 4, 5, 6, 7];
    if (repeatMode === "weekdays") return [1, 2, 3, 4, 5];
    return customDays;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setFieldErrors({});
    setSubmitting(true);

    try {
      // Editing an existing recurring task with scope "Delete the whole series"
      if (isEditing && isRecurring && editScope === "deleteSeries") {
        await deleteRecurrenceApi(task.recurrenceId);
        await onDeleted(task.id, "Series deleted (past & done tasks kept)");
        onClose();
        return;
      }

      // Editing "This and future tasks" updates the Recurrence series
      if (isEditing && isRecurring && editScope === "future") {
        const result = await updateRecurrenceApi(task.recurrenceId, {
          title: form.title,
          categoryId: form.categoryId ? form.categoryId : null,
          startTime: form.startTime,
          endTime: form.endTime,
          notes: form.notes.trim() ? form.notes.trim() : null,
          remindBeforeMin: Number(form.remindBeforeMin),
          daysOfWeek: resolveDaysOfWeek(),
          endDate: endsMode === "on" && endDate ? endDate : null,
        });
        await onSaved({
          conflictsCount: result.conflictsCount || 0,
          message:
            result.conflictsCount > 0
              ? `Updated series (${result.conflictsCount} overlapping)`
              : "Updated this and future tasks",
        });
        onClose();
        return;
      }

      // Creating a brand new repeating task calls POST /api/recurrences
      if (!isEditing && repeatMode !== "none") {
        const result = await createRecurrenceApi({
          title: form.title,
          categoryId: form.categoryId ? form.categoryId : null,
          startTime: form.startTime,
          endTime: form.endTime,
          notes: form.notes.trim() ? form.notes.trim() : null,
          remindBeforeMin: Number(form.remindBeforeMin),
          daysOfWeek: resolveDaysOfWeek(),
          startDate: form.date,
          endDate: endsMode === "on" && endDate ? endDate : null,
        });
        await onSaved({
          conflictsCount: result.conflictsCount || 0,
          message:
            result.conflictsCount > 0
              ? `Created ${result.generatedCount} repeating tasks (${result.conflictsCount} overlapping)`
              : `Created ${result.generatedCount} repeating tasks`,
        });
        onClose();
        return;
      }

      const payload = {
        title: form.title,
        categoryId: form.categoryId ? form.categoryId : null,
        date: form.date,
        startTime: form.startTime,
        endTime: form.endTime,
        notes: form.notes.trim() ? form.notes.trim() : null,
        remindBeforeMin: Number(form.remindBeforeMin),
        ...(isEditing ? { status: form.status } : {}),
      };

      const result = isEditing
        ? await updateTaskApi(task.id, payload)
        : await createTaskApi(payload);
      await onSaved(result);
      onClose();
    } catch (err) {
      const parsed = parseApiError(err, "Could not save task.");
      setError(parsed.message);
      setFieldErrors(parsed.fieldErrors);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!task) return;
    setDeleting(true);
    setError("");
    try {
      const res = await deleteTaskApi(task.id);
      await onDeleted(
        task.id,
        res.skipped ? "Occurrence skipped" : "Task deleted"
      );
      onClose();
    } catch (err) {
      setError(parseApiError(err, "Could not delete task.").message);
      setDeleting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h2
            id="task-modal-title"
            className="text-lg font-semibold text-slate-900"
          >
            {isEditing ? "Edit Task" : "New Task"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-2 py-1 text-sm text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          >
            Close
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {isOutsideStudyHours && (
          <div
            role="status"
            className="mt-4 rounded-md border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-900"
          >
            <p className="font-medium">
              ⏱ Outside your study hours (you can still save)
            </p>
          </div>
        )}

        {conflicts.length > 0 && (
          <div
            role="status"
            className="mt-4 rounded-md border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-900"
          >
            <p className="font-medium">
              Heads up: overlaps with {conflicts.length}{" "}
              {conflicts.length === 1 ? "task" : "tasks"} (you can still save)
            </p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-amber-800">
              {conflicts.map((c) => (
                <li key={c.id}>
                  <span className="font-medium">{c.title}</span> ({c.startTime}–
                  {c.endTime})
                </li>
              ))}
            </ul>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
          {isEditing && isRecurring && (
            <div className="rounded-lg border border-indigo-200 bg-indigo-50/70 p-3">
              <p className="text-xs font-semibold text-indigo-900">
                ↻ Recurring task — choose what to change
              </p>
              <div className="mt-2 space-y-1.5 text-xs text-slate-800">
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="radio"
                    name="editScope"
                    value="single"
                    checked={editScope === "single"}
                    onChange={() => setEditScope("single")}
                  />
                  This task only
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="radio"
                    name="editScope"
                    value="future"
                    checked={editScope === "future"}
                    onChange={() => setEditScope("future")}
                  />
                  This and future tasks
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-red-700">
                  <input
                    type="radio"
                    name="editScope"
                    value="deleteSeries"
                    checked={editScope === "deleteSeries"}
                    onChange={() => setEditScope("deleteSeries")}
                  />
                  Delete the whole series (keeps past &amp; done tasks)
                </label>
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="task-title"
              className="block text-sm font-medium text-slate-700"
            >
              Title
            </label>
            <input
              id="task-title"
              name="title"
              type="text"
              required
              autoFocus
              placeholder="e.g. Solve 3 Graph problems"
              value={form.title}
              onChange={handleChange}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
            />
            {fieldErrors.title && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.title}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Category
            </label>
            <CategoryDropdown
              categories={categories}
              value={form.categoryId}
              onChange={(categoryId) => {
                setForm((prev) => ({ ...prev, categoryId }));
                setFieldErrors((prev) => ({ ...prev, categoryId: undefined }));
              }}
            />
            {fieldErrors.categoryId && (
              <p className="mt-1 text-xs text-red-600">
                {fieldErrors.categoryId}
              </p>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="task-date"
                className="block text-sm font-medium text-slate-700"
              >
                Date
              </label>
              <input
                id="task-date"
                name="date"
                type="date"
                required
                value={form.date}
                onChange={handleChange}
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-2 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
              />
              {fieldErrors.date && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.date}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="task-start"
                className="block text-sm font-medium text-slate-700"
              >
                Start time
              </label>
              <input
                id="task-start"
                name="startTime"
                type="time"
                required
                value={form.startTime}
                onChange={handleChange}
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-2 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
              />
              {fieldErrors.startTime && (
                <p className="mt-1 text-xs text-red-600">
                  {fieldErrors.startTime}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="task-end"
                className="block text-sm font-medium text-slate-700"
              >
                End time
              </label>
              <input
                id="task-end"
                name="endTime"
                type="time"
                required
                value={form.endTime}
                onChange={handleChange}
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-2 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
              />
              {fieldErrors.endTime && (
                <p className="mt-1 text-xs text-red-600">
                  {fieldErrors.endTime}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {checkingConflicts ? (
                <p className="text-xs text-slate-400">
                  Checking for conflicts...
                </p>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={handleSuggestTime}
                disabled={suggesting}
                className="rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {suggesting ? "Finding slots..." : "Suggest a time"}
              </button>
            </div>

            {suggestError && (
              <p className="text-xs text-red-600">{suggestError}</p>
            )}

            {suggestChecked && suggestedSlots.length === 0 && (
              <p className="text-xs text-slate-500">
                No free slots found in the next 7 days for this duration.
              </p>
            )}

            {suggestedSlots.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {suggestedSlots.map((slot) => (
                  <button
                    key={`${slot.date}-${slot.startTime}-${slot.endTime}`}
                    type="button"
                    onClick={() => applySuggestedSlot(slot)}
                    className="rounded-full border border-indigo-200 bg-white px-2.5 py-1 text-xs font-medium text-indigo-700 transition hover:border-indigo-400 hover:bg-indigo-50"
                  >
                    {slot.date} · {slot.startTime}–{slot.endTime}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="task-remind"
                className="block text-sm font-medium text-slate-700"
              >
                Reminder
              </label>
              <select
                id="task-remind"
                name="remindBeforeMin"
                value={form.remindBeforeMin}
                onChange={handleChange}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
              >
                {REMINDER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              {fieldErrors.remindBeforeMin && (
                <p className="mt-1 text-xs text-red-600">
                  {fieldErrors.remindBeforeMin}
                </p>
              )}
            </div>

            {isEditing && editScope === "single" && (
              <div>
                <label
                  htmlFor="task-status"
                  className="block text-sm font-medium text-slate-700"
                >
                  Status
                </label>
                <select
                  id="task-status"
                  name="status"
                  value={form.status}
                  onChange={handleChange}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                >
                  {STATUS_OPTIONS.map((opt) => {
                    const disableDone = opt.value === "DONE" && isFutureDate;
                    return (
                      <option
                        key={opt.value}
                        value={opt.value}
                        disabled={disableDone}
                      >
                        {opt.label}
                        {disableDone ? " (available on the day)" : ""}
                      </option>
                    );
                  })}
                </select>
                {isFutureDate && (
                  <p className="mt-1 text-xs text-slate-500">
                    {wasDoneMovedToFuture
                      ? "Moved to a future date — status will reset to Pending."
                      : "You can mark this done on the day."}
                  </p>
                )}
              </div>
            )}
          </div>

          {((!isEditing) || (isRecurring && editScope === "future")) && (
            <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div>
                <label
                  htmlFor="task-repeat"
                  className="block text-sm font-medium text-slate-700"
                >
                  Repeat
                </label>
                <select
                  id="task-repeat"
                  value={repeatMode}
                  onChange={(e) => setRepeatMode(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                >
                  {(isEditing
                    ? REPEAT_OPTIONS.filter((opt) => opt.value !== "none")
                    : REPEAT_OPTIONS
                  ).map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {repeatMode === "custom" && (
                <div>
                  <p className="text-xs font-medium text-slate-600">Days</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {ISO_DAYS.map((day) => {
                      const active = customDays.includes(day.value);
                      return (
                        <button
                          key={day.value}
                          type="button"
                          onClick={() => toggleCustomDay(day.value)}
                          className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                            active
                              ? "border-indigo-600 bg-indigo-600 text-white"
                              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          {day.label}
                        </button>
                      );
                    })}
                  </div>
                  {fieldErrors.daysOfWeek && (
                    <p className="mt-1 text-xs text-red-600">
                      {fieldErrors.daysOfWeek}
                    </p>
                  )}
                </div>
              )}

              {repeatMode !== "none" && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="task-ends"
                      className="block text-xs font-medium text-slate-600"
                    >
                      Ends
                    </label>
                    <select
                      id="task-ends"
                      value={endsMode}
                      onChange={(e) => setEndsMode(e.target.value)}
                      className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                    >
                      <option value="never">Never</option>
                      <option value="on">On date</option>
                    </select>
                  </div>

                  {endsMode === "on" && (
                    <div>
                      <label
                        htmlFor="task-end-date"
                        className="block text-xs font-medium text-slate-600"
                      >
                        End date
                      </label>
                      <input
                        id="task-end-date"
                        type="date"
                        min={form.date || undefined}
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                      />
                      {fieldErrors.endDate && (
                        <p className="mt-1 text-xs text-red-600">
                          {fieldErrors.endDate}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div>
            <label
              htmlFor="task-notes"
              className="block text-sm font-medium text-slate-700"
            >
              Notes <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <textarea
              id="task-notes"
              name="notes"
              rows={2}
              value={form.notes}
              onChange={handleChange}
              placeholder="Links, chapter numbers, or details..."
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
            />
            {fieldErrors.notes && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.notes}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <div>
              {isEditing &&
                (confirmingDelete ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-red-700">
                      Delete task?
                    </span>
                    <button
                      type="button"
                      onClick={() => setConfirmingDelete(false)}
                      disabled={deleting}
                      className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      No
                    </button>
                    <button
                      type="button"
                      onClick={handleDelete}
                      disabled={deleting}
                      className="rounded-md bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-60"
                    >
                      {deleting ? "Deleting..." : "Yes, delete"}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmingDelete(true)}
                    className="rounded-md border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                  >
                    Delete
                  </button>
                ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting || deleting}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || deleting}
                className={`rounded-md px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-60 ${
                  isEditing && isRecurring && editScope === "deleteSeries"
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-indigo-600 hover:bg-indigo-700"
                }`}
              >
                {submitting
                  ? "Saving..."
                  : isEditing && isRecurring && editScope === "deleteSeries"
                    ? "Delete series"
                    : isEditing
                      ? "Save changes"
                      : repeatMode !== "none"
                        ? "Create repeating task"
                        : "Create task"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
