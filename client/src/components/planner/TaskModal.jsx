import { useEffect, useRef, useState } from "react";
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
  checkCanMarkDone,
  isPastDate,
  minutesToTime,
  timeToMinutes,
} from "../../utils/time";
import { Button, Input, Modal, Select, Textarea } from "../ui";
import { RepeatIcon, SparkleIcon, TrashIcon, WarningIcon } from "../ui/Icons";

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
  { value: 1, label: "1 minute before" },
  { value: 2, label: "2 minutes before" },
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

function CategoryDropdown({ categories, value, onChange, disabled = false }) {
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
        disabled={disabled}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev);
        }}
        className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-sky-300 bg-white px-3 py-2 text-sm text-ink-strong transition focus:border-brand-600 focus:ring-2 focus:ring-brand-200 focus:outline-none disabled:cursor-not-allowed disabled:opacity-65 dark:border-[#628490] dark:bg-[#1A333A] dark:text-[#F4F1EA] dark:focus:border-[#ACC0D3] dark:focus:ring-[#ACC0D3]/30 dark:disabled:text-[#8BA2AE]"
      >
        <span className="flex items-center gap-2 truncate">
          {selected ? (
            <>
              <span
                className="h-3 w-3 shrink-0 rounded-full border border-black/10 dark:border-white/20"
                style={{ backgroundColor: selected.color }}
                aria-hidden="true"
              />
              <span>{selected.name}</span>
            </>
          ) : (
            <span className="text-muted dark:text-[#ACC0D3]">No category</span>
          )}
        </span>
        <span className="text-xs text-muted dark:text-[#ACC0D3]">
          {open ? "▲" : "▼"}
        </span>
      </button>

      {open && !disabled && (
        <ul
          role="listbox"
          className="absolute z-40 mt-1 max-h-48 w-full overflow-y-auto rounded-xl border border-sky-200 bg-white py-1 text-sm shadow-(--shadow-lift) dark:border-[#30525C] dark:bg-[#224550] dark:shadow-none"
        >
          <li>
            <button
              type="button"
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
              className={`flex w-full cursor-pointer items-center gap-2 px-3 py-1.5 text-left hover:bg-sky-50 dark:hover:bg-[#09A1A1]/20 ${
                !value
                  ? "bg-brand-50 font-medium text-brand-800 dark:bg-[#09A1A1]/20 dark:text-[#8FE3E3]"
                  : "text-muted dark:text-[#ACC0D3]"
              }`}
            >
              <span className="h-3 w-3 shrink-0 rounded-full border border-dashed border-sky-300 dark:border-[#628490]" />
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
                className={`flex w-full cursor-pointer items-center gap-2 px-3 py-1.5 text-left hover:bg-brand-50 dark:hover:bg-[#09A1A1]/20 ${
                  value === cat.id
                    ? "bg-brand-50 font-medium text-brand-800 dark:bg-[#09A1A1]/20 dark:text-[#8FE3E3]"
                    : "text-ink dark:text-[#F4F1EA]"
                }`}
              >
                <span
                  className="h-3 w-3 shrink-0 rounded-full border border-black/10 dark:border-white/20"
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
  now,
  timezone,
  defaultRemindBeforeMin = 10,
  onClose,
  onSaved,
  onDeleted,
}) {
  const isEditing = Boolean(task);
  const isRecurring = Boolean(task?.recurrenceId);
  const isEditingPast = isEditing && isPastDate(task?.date, todayStr);

  const [form, setForm] = useState({
    title: task?.title || "",
    categoryId: task?.categoryId || "",
    date: task?.date || initialValues?.date || "",
    startTime: task?.startTime || initialValues?.startTime || "09:00",
    endTime: task?.endTime || initialValues?.endTime || "10:00",
    notes: task?.notes || "",
    remindBeforeMin:
      task?.remindBeforeMin !== undefined
        ? task.remindBeforeMin
        : defaultRemindBeforeMin,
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

  const [suggestedSlots, setSuggestedSlots] = useState([]);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestError, setSuggestError] = useState("");
  const [suggestChecked, setSuggestChecked] = useState(false);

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

  const doneCheck = checkCanMarkDone(
    { date: form.date, startTime: form.startTime },
    now,
    timezone
  );
  const cannotMarkDone = !doneCheck.allowed;
  const wasDoneMovedToFuture =
    isEditing && task?.status === "DONE" && cannotMarkDone;

  // If the user changes date/startTime so the start is now in the future, reset DONE -> PENDING
  useEffect(() => {
    if (cannotMarkDone && form.status === "DONE") {
      setForm((prev) => ({ ...prev, status: "PENDING" }));
    }
  }, [cannotMarkDone, form.status]);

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
      // Existing past tasks only allow changing status (never rescheduling or editing details)
      if (isEditingPast) {
        const result = await updateTaskApi(task.id, { status: form.status });
        await onSaved(result);
        onClose();
        return;
      }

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
    <Modal
      title={isEditing ? "Edit Task" : "New Task"}
      onClose={onClose}
      maxWidth="max-w-lg"
    >
      {error && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-coral-300 bg-coral-50 px-3.5 py-2.5 text-sm text-coral-900 dark:border-[#7A3948] dark:bg-[#3D1F29] dark:text-[#FF9CAB]"
        >
          {error}
        </div>
      )}

      {isEditingPast && (
        <div
          role="note"
          className="mb-4 rounded-xl border border-peach-300 bg-peach-50 px-3.5 py-2.5 text-sm text-ink-strong dark:border-[#7A6141] dark:bg-[#332F25] dark:text-[#FBE2BF]"
        >
          Past tasks can only be marked done or skipped, or deleted.
        </div>
      )}

      {!isEditingPast && conflicts.length > 0 && (
        <div
          role="status"
          className="mb-4 rounded-xl border border-coral-300 bg-coral-50 px-3.5 py-2.5 text-sm text-coral-900 dark:border-[#7A3948] dark:bg-[#3D1F29] dark:text-[#FF9CAB]"
        >
          <p className="flex items-center gap-1.5 font-semibold">
            <WarningIcon className="h-4 w-4 shrink-0" />
            Overlaps with {conflicts.length}{" "}
            {conflicts.length === 1 ? "task" : "tasks"} (you can still save)
          </p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs">
            {conflicts.map((c) => (
              <li key={c.id}>
                <span className="font-medium">{c.title}</span> ({c.startTime}–
                {c.endTime})
              </li>
            ))}
          </ul>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {isEditing && isRecurring && !isEditingPast && (
            <div className="rounded-xl border border-brand-200 bg-brand-50/70 p-3 dark:border-[#09A1A1]/45 dark:bg-[#09A1A1]/15">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-brand-800 dark:text-[#8FE3E3]">
                <RepeatIcon className="h-3.5 w-3.5" />
                Recurring task — choose what to change
              </p>
              <div className="mt-2 space-y-1.5 text-xs text-ink dark:text-[#F4F1EA]">
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="radio"
                    name="editScope"
                    value="single"
                    checked={editScope === "single"}
                    onChange={() => setEditScope("single")}
                    className="accent-[#09A1A1]"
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
                    className="accent-[#09A1A1]"
                  />
                  This and future tasks
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-coral-700 dark:text-[#FF9CAB]">
                  <input
                    type="radio"
                    name="editScope"
                    value="deleteSeries"
                    checked={editScope === "deleteSeries"}
                    onChange={() => setEditScope("deleteSeries")}
                    className="accent-[#F76C82]"
                  />
                  Delete the whole series (keeps past &amp; done tasks)
                </label>
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="task-title"
              className="block text-sm font-medium text-ink dark:text-[#F4F1EA]"
            >
              Title
            </label>
            <input
              id="task-title"
              name="title"
              type="text"
              required
              autoFocus={!isEditingPast}
              disabled={isEditingPast}
              placeholder="e.g. Solve 3 Graph problems"
              value={form.title}
              onChange={handleChange}
              className="mt-1 w-full rounded-xl border border-sky-300 bg-white px-3 py-2 text-sm text-ink-strong placeholder:text-muted-light focus:border-brand-600 focus:ring-2 focus:ring-brand-200 focus:outline-none disabled:cursor-not-allowed disabled:opacity-65 dark:border-[#628490] dark:bg-[#1A333A] dark:text-[#F4F1EA] dark:placeholder:text-[#9AB3C0] dark:focus:border-[#ACC0D3] dark:focus:ring-[#ACC0D3]/30 dark:disabled:text-[#8BA2AE]"
            />
            {fieldErrors.title && (
              <p className="mt-1 text-xs font-medium text-coral-700 dark:text-[#FF9CAB]">
                {fieldErrors.title}
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-ink dark:text-[#F4F1EA]">
              Category
            </label>
            <CategoryDropdown
              categories={categories}
              value={form.categoryId}
              disabled={isEditingPast}
              onChange={(categoryId) => {
                setForm((prev) => ({ ...prev, categoryId }));
                setFieldErrors((prev) => ({ ...prev, categoryId: undefined }));
              }}
            />
            {fieldErrors.categoryId && (
              <p className="mt-1 text-xs font-medium text-coral-700 dark:text-[#FF9CAB]">
                {fieldErrors.categoryId}
              </p>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="task-date"
                className="block text-sm font-medium text-ink dark:text-[#F4F1EA]"
              >
                Date
              </label>
              <input
                id="task-date"
                name="date"
                type="date"
                required
                min={isEditingPast ? undefined : todayStr || undefined}
                disabled={isEditingPast}
                value={form.date}
                onChange={handleChange}
                className="mt-1 w-full rounded-xl border border-sky-300 bg-white px-2.5 py-2 text-sm text-ink-strong focus:border-brand-600 focus:ring-2 focus:ring-brand-200 focus:outline-none disabled:cursor-not-allowed disabled:opacity-65 dark:border-[#628490] dark:bg-[#1A333A] dark:text-[#F4F1EA] dark:focus:border-[#ACC0D3] dark:focus:ring-[#ACC0D3]/30 dark:disabled:text-[#8BA2AE]"
              />
              {fieldErrors.date && (
                <p className="mt-1 text-xs font-medium text-coral-700 dark:text-[#FF9CAB]">
                  {fieldErrors.date}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="task-start"
                className="block text-sm font-medium text-ink dark:text-[#F4F1EA]"
              >
                Start time
              </label>
              <input
                id="task-start"
                name="startTime"
                type="time"
                required
                disabled={isEditingPast}
                value={form.startTime}
                onChange={handleChange}
                className="mt-1 w-full rounded-xl border border-sky-300 bg-white px-2.5 py-2 text-sm text-ink-strong focus:border-brand-600 focus:ring-2 focus:ring-brand-200 focus:outline-none disabled:cursor-not-allowed disabled:opacity-65 dark:border-[#628490] dark:bg-[#1A333A] dark:text-[#F4F1EA] dark:focus:border-[#ACC0D3] dark:focus:ring-[#ACC0D3]/30 dark:disabled:text-[#8BA2AE]"
              />
              {fieldErrors.startTime && (
                <p className="mt-1 text-xs font-medium text-coral-700 dark:text-[#FF9CAB]">
                  {fieldErrors.startTime}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="task-end"
                className="block text-sm font-medium text-ink dark:text-[#F4F1EA]"
              >
                End time
              </label>
              <input
                id="task-end"
                name="endTime"
                type="time"
                required
                disabled={isEditingPast}
                value={form.endTime}
                onChange={handleChange}
                className="mt-1 w-full rounded-xl border border-sky-300 bg-white px-2.5 py-2 text-sm text-ink-strong focus:border-brand-600 focus:ring-2 focus:ring-brand-200 focus:outline-none disabled:cursor-not-allowed disabled:opacity-65 dark:border-[#628490] dark:bg-[#1A333A] dark:text-[#F4F1EA] dark:focus:border-[#ACC0D3] dark:focus:ring-[#ACC0D3]/30 dark:disabled:text-[#8BA2AE]"
              />
              {fieldErrors.endTime && (
                <p className="mt-1 text-xs font-medium text-coral-700 dark:text-[#FF9CAB]">
                  {fieldErrors.endTime}
                </p>
              )}
            </div>
          </div>

          {!isEditingPast && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {checkingConflicts ? (
                  <p className="text-xs text-muted dark:text-[#ACC0D3]">
                    Checking for conflicts...
                  </p>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={handleSuggestTime}
                  disabled={suggesting}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-800 transition hover:bg-brand-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-[#09A1A1]/50 dark:bg-[#09A1A1]/20 dark:text-[#8FE3E3] dark:hover:bg-[#09A1A1]/30"
                >
                  <SparkleIcon className="h-3.5 w-3.5" />
                  {suggesting ? "Finding slots..." : "Suggest a time"}
                </button>
              </div>

              {suggestError && (
                <p className="text-xs font-medium text-coral-700 dark:text-[#FF9CAB]">
                  {suggestError}
                </p>
              )}

              {suggestChecked && suggestedSlots.length === 0 && (
                <p className="text-xs text-muted dark:text-[#ACC0D3]">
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
                      className="cursor-pointer rounded-full border border-brand-200 bg-white px-2.5 py-1 text-xs font-medium text-brand-800 transition hover:border-brand-600 hover:bg-brand-50 dark:border-[#5484A4] dark:bg-[#1A333A] dark:text-[#8FE3E3] dark:hover:border-[#8FE3E3] dark:hover:bg-[#09A1A1]/20"
                    >
                      {slot.date} · {slot.startTime}–{slot.endTime}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="task-remind"
                className="block text-sm font-medium text-ink dark:text-[#F4F1EA]"
              >
                Reminder
              </label>
              <select
                id="task-remind"
                name="remindBeforeMin"
                disabled={isEditingPast}
                value={form.remindBeforeMin}
                onChange={handleChange}
                className="mt-1 w-full rounded-xl border border-sky-300 bg-white px-3 py-2 text-sm text-ink-strong focus:border-brand-600 focus:ring-2 focus:ring-brand-200 focus:outline-none disabled:cursor-not-allowed disabled:opacity-65 dark:border-[#628490] dark:bg-[#1A333A] dark:text-[#F4F1EA] dark:focus:border-[#ACC0D3] dark:focus:ring-[#ACC0D3]/30 dark:disabled:text-[#8BA2AE]"
              >
                {REMINDER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
                {!REMINDER_OPTIONS.some(
                  (opt) => opt.value === Number(form.remindBeforeMin)
                ) && (
                  <option value={form.remindBeforeMin}>
                    {form.remindBeforeMin} minutes before
                  </option>
                )}
              </select>
              {fieldErrors.remindBeforeMin && (
                <p className="mt-1 text-xs font-medium text-coral-700 dark:text-[#FF9CAB]">
                  {fieldErrors.remindBeforeMin}
                </p>
              )}
            </div>

            {isEditing && editScope === "single" && (
              <div>
                <label
                  htmlFor="task-status"
                  className="block text-sm font-medium text-ink dark:text-[#F4F1EA]"
                >
                  Status
                </label>
                <select
                  id="task-status"
                  name="status"
                  value={form.status}
                  onChange={handleChange}
                  className="mt-1 w-full rounded-xl border border-sky-300 bg-white px-3 py-2 text-sm text-ink-strong focus:border-brand-600 focus:ring-2 focus:ring-brand-200 focus:outline-none dark:border-[#628490] dark:bg-[#1A333A] dark:text-[#F4F1EA] dark:focus:border-[#ACC0D3] dark:focus:ring-[#ACC0D3]/30"
                >
                  {STATUS_OPTIONS.map((opt) => {
                    const disableDone = opt.value === "DONE" && cannotMarkDone;
                    return (
                      <option
                        key={opt.value}
                        value={opt.value}
                        disabled={disableDone}
                      >
                        {opt.label}
                        {disableDone ? ` (${doneCheck.reason})` : ""}
                      </option>
                    );
                  })}
                </select>
                {cannotMarkDone && (
                  <p className="mt-1 text-xs text-muted dark:text-[#ACC0D3]">
                    {wasDoneMovedToFuture
                      ? "Moved to a future start time — status will reset to Pending."
                      : doneCheck.reason}
                  </p>
                )}
              </div>
            )}
          </div>

          {!isEditingPast && (!isEditing || (isRecurring && editScope === "future")) && (
            <div className="space-y-3 rounded-xl border border-sky-200 bg-sky-50/70 p-3 dark:border-[#30525C] dark:bg-[#1A333A]">
              <div>
                <label
                  htmlFor="task-repeat"
                  className="block text-sm font-medium text-ink dark:text-[#F4F1EA]"
                >
                  Repeat
                </label>
                <select
                  id="task-repeat"
                  value={repeatMode}
                  onChange={(e) => setRepeatMode(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-sky-300 bg-white px-3 py-2 text-sm text-ink-strong focus:border-brand-600 focus:ring-2 focus:ring-brand-200 focus:outline-none dark:border-[#628490] dark:bg-[#224550] dark:text-[#F4F1EA] dark:focus:border-[#ACC0D3] dark:focus:ring-[#ACC0D3]/30"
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
                  <p className="text-xs font-medium text-muted dark:text-[#ACC0D3]">
                    Days
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {ISO_DAYS.map((day) => {
                      const active = customDays.includes(day.value);
                      return (
                        <button
                          key={day.value}
                          type="button"
                          onClick={() => toggleCustomDay(day.value)}
                          className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                            active
                              ? "border-brand-600 bg-brand-600 text-white dark:border-[#09A1A1] dark:bg-[#09A1A1] dark:text-[#0B1F24]"
                              : "border-sky-300 bg-white text-ink hover:bg-sky-50 dark:border-[#628490] dark:bg-[#224550] dark:text-[#ACC0D3] dark:hover:bg-[#30525C] dark:hover:text-[#F4F1EA]"
                          }`}
                        >
                          {day.label}
                        </button>
                      );
                    })}
                  </div>
                  {fieldErrors.daysOfWeek && (
                    <p className="mt-1 text-xs font-medium text-coral-700 dark:text-[#FF9CAB]">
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
                      className="block text-xs font-medium text-muted dark:text-[#ACC0D3]"
                    >
                      Ends
                    </label>
                    <select
                      id="task-ends"
                      value={endsMode}
                      onChange={(e) => setEndsMode(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-sky-300 bg-white px-2.5 py-1.5 text-sm text-ink-strong focus:border-brand-600 focus:ring-2 focus:ring-brand-200 focus:outline-none dark:border-[#628490] dark:bg-[#224550] dark:text-[#F4F1EA] dark:focus:border-[#ACC0D3] dark:focus:ring-[#ACC0D3]/30"
                    >
                      <option value="never">Never</option>
                      <option value="on">On date</option>
                    </select>
                  </div>

                  {endsMode === "on" && (
                    <div>
                      <label
                        htmlFor="task-end-date"
                        className="block text-xs font-medium text-muted dark:text-[#ACC0D3]"
                      >
                        End date
                      </label>
                      <input
                        id="task-end-date"
                        type="date"
                        min={form.date || todayStr || undefined}
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-sky-300 bg-white px-2.5 py-1.5 text-sm text-ink-strong focus:border-brand-600 focus:ring-2 focus:ring-brand-200 focus:outline-none dark:border-[#628490] dark:bg-[#224550] dark:text-[#F4F1EA] dark:focus:border-[#ACC0D3] dark:focus:ring-[#ACC0D3]/30"
                      />
                      {fieldErrors.endDate && (
                        <p className="mt-1 text-xs font-medium text-coral-700 dark:text-[#FF9CAB]">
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
              className="block text-sm font-medium text-ink dark:text-[#F4F1EA]"
            >
              Notes{" "}
              <span className="font-normal text-muted dark:text-[#ACC0D3]">
                (optional)
              </span>
            </label>
            <textarea
              id="task-notes"
              name="notes"
              rows={2}
              disabled={isEditingPast}
              value={form.notes}
              onChange={handleChange}
              placeholder="Links, chapter numbers, or details..."
              className="mt-1 w-full rounded-xl border border-sky-300 bg-white px-3 py-2 text-sm text-ink-strong placeholder:text-muted-light focus:border-brand-600 focus:ring-2 focus:ring-brand-200 focus:outline-none disabled:cursor-not-allowed disabled:opacity-65 dark:border-[#628490] dark:bg-[#1A333A] dark:text-[#F4F1EA] dark:placeholder:text-[#9AB3C0] dark:focus:border-[#ACC0D3] dark:focus:ring-[#ACC0D3]/30 dark:disabled:text-[#8BA2AE]"
            />
            {fieldErrors.notes && (
              <p className="mt-1 text-xs font-medium text-coral-700 dark:text-[#FF9CAB]">
                {fieldErrors.notes}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sky-100 pt-4 dark:border-[#ACC0D3]/12">
            <div>
              {isEditing &&
                (confirmingDelete ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-coral-700 dark:text-[#FF9CAB]">
                      Delete task?
                    </span>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={deleting}
                      onClick={() => setConfirmingDelete(false)}
                    >
                      No
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      loading={deleting}
                      onClick={handleDelete}
                    >
                      {deleting ? "Deleting..." : "Yes, delete"}
                    </Button>
                  </div>
                ) : (
                  <Button
                    variant="dangerOutline"
                    size="sm"
                    onClick={() => setConfirmingDelete(true)}
                  >
                    <TrashIcon className="h-3.5 w-3.5" />
                    Delete
                  </Button>
                ))}
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                disabled={submitting || deleting}
                onClick={onClose}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant={
                  isEditing && isRecurring && editScope === "deleteSeries"
                    ? "danger"
                    : "primary"
                }
                loading={submitting}
                disabled={deleting}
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
              </Button>
            </div>
          </div>
        </form>
      </Modal>
  );
}
