import { useRef, useState } from "react";
import { copyDayApi, moveUnfinishedApi } from "../../api/tasks";
import { parseApiError } from "../../utils/errors";
import { addDays } from "../../utils/time";

export default function DaySidebar({
  date,
  isFuture,
  tasks,
  onTaskClick,
  onToggleDone,
  togglingId,
  onActionComplete,
}) {
  const tomorrow = addDays(date, 1);
  const [copyDate, setCopyDate] = useState(tomorrow);
  const [busyAction, setBusyAction] = useState("");
  const [feedback, setFeedback] = useState(null);
  // Synchronous ref guard prevents rapid double-clicks from sending duplicate requests
  const inFlightRef = useRef(false);

  const pendingCount = tasks.filter((t) => t.status === "PENDING").length;

  async function handleMoveUnfinished() {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setBusyAction("move");
    setFeedback(null);
    try {
      const result = await moveUnfinishedApi({
        fromDate: date,
        toDate: tomorrow,
      });
      const movedCount = result.moved ?? result.movedTasks.length;
      const skippedCount = result.skipped ?? 0;
      const conflictCount = result.conflicts.length;

      if (movedCount === 0 && skippedCount === 0) {
        setFeedback({
          tone: "info",
          message: "No pending tasks to move.",
        });
      } else {
        const parts = [];
        if (movedCount > 0) {
          parts.push(
            `Moved ${movedCount} unfinished ${
              movedCount === 1 ? "task" : "tasks"
            } to ${tomorrow}`
          );
        }
        if (skippedCount > 0) {
          parts.push(
            `${movedCount > 0 ? "skipped" : "Skipped"} ${skippedCount} that already ${
              skippedCount === 1 ? "exists" : "exist"
            }`
          );
        }
        const conflictSuffix =
          conflictCount > 0
            ? ` (${conflictCount} ${
                conflictCount === 1 ? "conflict" : "conflicts"
              } on target day)`
            : "";

        setFeedback({
          tone: conflictCount > 0 ? "warning" : movedCount > 0 ? "success" : "info",
          message: `${parts.join(", ")}.${conflictSuffix}`,
          conflicts: result.conflicts,
        });
      }
      await onActionComplete();
    } catch (err) {
      setFeedback({
        tone: "error",
        message: parseApiError(err, "Failed to move unfinished tasks.").message,
      });
    } finally {
      inFlightRef.current = false;
      setBusyAction("");
    }
  }

  async function handleCopyDay(e) {
    e.preventDefault();
    if (!copyDate || inFlightRef.current) return;
    inFlightRef.current = true;
    setBusyAction("copy");
    setFeedback(null);
    try {
      const result = await copyDayApi({
        fromDate: date,
        toDate: copyDate,
      });
      const copiedCount = result.copied ?? result.tasks.length;
      const skippedCount = result.skipped ?? 0;
      const conflictCount = result.conflicts?.length || 0;

      if (copiedCount === 0 && skippedCount === 0) {
        setFeedback({
          tone: "info",
          message: "No tasks on this day to copy.",
        });
      } else {
        const parts = [];
        if (copiedCount > 0) {
          parts.push(
            `Copied ${copiedCount} ${copiedCount === 1 ? "task" : "tasks"}`
          );
        }
        if (skippedCount > 0) {
          parts.push(
            `${copiedCount > 0 ? "skipped" : "Skipped"} ${skippedCount} that already ${
              skippedCount === 1 ? "exists" : "exist"
            }`
          );
        }
        const conflictSuffix =
          conflictCount > 0
            ? ` (${conflictCount} ${
                conflictCount === 1 ? "conflict" : "conflicts"
              } on target day)`
            : "";

        setFeedback({
          tone: conflictCount > 0 ? "warning" : copiedCount > 0 ? "success" : "info",
          message: `${parts.join(", ")}.${conflictSuffix}`,
          conflicts: result.conflicts || [],
        });
      }
      await onActionComplete();
    } catch (err) {
      setFeedback({
        tone: "error",
        message: parseApiError(err, "Failed to copy day.").message,
      });
    } finally {
      inFlightRef.current = false;
      setBusyAction("");
    }
  }

  const feedbackStyle =
    feedback?.tone === "error"
      ? "border-red-200 bg-red-50 text-red-700"
      : feedback?.tone === "warning"
        ? "border-amber-300 bg-amber-50 text-amber-900"
        : feedback?.tone === "success"
          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
          : "border-slate-200 bg-slate-50 text-slate-700";

  return (
    <aside className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div>
        <h2 className="text-base font-semibold text-slate-900">
          Tasks for {date}
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          {tasks.length} total · {pendingCount} pending
        </p>
      </div>

      {tasks.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-200 px-3 py-6 text-center text-sm text-slate-500">
          No tasks scheduled for this day.
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {tasks.map((task) => {
            const isDone = task.status === "DONE";
            const isSkipped = task.status === "SKIPPED";
            return (
              <li
                key={task.id}
                className={`flex items-start gap-2.5 px-3 py-2.5 transition hover:bg-slate-50 ${
                  isDone || isSkipped ? "opacity-65" : ""
                }`}
              >
                <input
                  type="checkbox"
                  checked={isDone}
                  disabled={togglingId === task.id || isFuture}
                  title={
                    isFuture ? "You can mark this done on the day" : undefined
                  }
                  onChange={() => {
                    if (isFuture) return;
                    onToggleDone(task);
                  }}
                  aria-label={
                    isFuture
                      ? "You can mark this done on the day"
                      : `Mark ${task.title} as done`
                  }
                  className={`mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 ${
                    isFuture ? "cursor-not-allowed opacity-50" : ""
                  }`}
                />
                <button
                  type="button"
                  onClick={() => onTaskClick(task)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor: task.category?.color || "#6366f1",
                      }}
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
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {task.startTime}–{task.endTime}
                    {task.category ? ` · ${task.category.name}` : ""}
                    {isSkipped ? " · Skipped" : ""}
                  </p>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {feedback && (
        <div
          role="status"
          className={`rounded-md border px-3 py-2 text-xs ${feedbackStyle}`}
        >
          <p className="font-medium">{feedback.message}</p>
          {feedback.conflicts?.length > 0 && (
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              {feedback.conflicts.map((c) => (
                <li key={c.id}>
                  {c.title} ({c.startTime}–{c.endTime})
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="space-y-3 border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={handleMoveUnfinished}
          disabled={Boolean(busyAction)}
          className="w-full rounded-md border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm font-medium text-indigo-700 transition hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busyAction === "move"
            ? "Moving..."
            : "Move unfinished to tomorrow"}
        </button>

        <form onSubmit={handleCopyDay} className="space-y-2">
          <label
            htmlFor="copy-day-date"
            className="block text-xs font-medium text-slate-600"
          >
            Copy this day to...
          </label>
          <div className="flex gap-2">
            <input
              id="copy-day-date"
              type="date"
              required
              value={copyDate}
              onChange={(e) => setCopyDate(e.target.value)}
              className="min-w-0 flex-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={Boolean(busyAction)}
              className="shrink-0 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busyAction === "copy" ? "Copying..." : "Copy"}
            </button>
          </div>
        </form>
      </div>
    </aside>
  );
}
