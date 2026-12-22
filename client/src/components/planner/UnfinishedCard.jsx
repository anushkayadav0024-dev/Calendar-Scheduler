import { useMemo, useRef, useState } from "react";
import { resolveUnfinishedApi } from "../../api/planner";
import { parseApiError } from "../../utils/errors";

export default function UnfinishedCard({ groups, onResolved }) {
  const allTasks = useMemo(
    () => (groups || []).flatMap((g) => g.tasks),
    [groups]
  );

  const [selectedIds, setSelectedIds] = useState([]);
  const [busyAction, setBusyAction] = useState("");
  const [feedback, setFeedback] = useState(null);
  const inFlightRef = useRef(false);

  // Only render when there are unfinished tasks from earlier days (or a just-shown message)
  if (allTasks.length === 0 && !feedback) {
    return null;
  }

  function toggleTask(id) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function toggleAll() {
    if (selectedIds.length === allTasks.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(allTasks.map((t) => t.id));
    }
  }

  async function handleAction(action) {
    if (selectedIds.length === 0 || inFlightRef.current) return;
    inFlightRef.current = true;
    setBusyAction(action);
    setFeedback(null);

    try {
      const result = await resolveUnfinishedApi({
        taskIds: selectedIds,
        action,
      });
      const verb = action === "skip" ? "Skipped" : "Moved";
      const target =
        action === "moveToToday"
          ? " to today"
          : action === "moveToTomorrow"
            ? " to tomorrow"
            : "";
      const parts = [];
      if (result.updated > 0) {
        parts.push(
          `${verb} ${result.updated} ${
            result.updated === 1 ? "task" : "tasks"
          }${target}`
        );
      }
      if (result.skipped > 0) {
        parts.push(
          `${result.updated > 0 ? "skipped" : "Skipped"} ${result.skipped} already existing`
        );
      }
      const conflictCount = result.conflicts?.length || 0;
      const conflictSuffix =
        conflictCount > 0
          ? ` (${conflictCount} ${conflictCount === 1 ? "conflict" : "conflicts"})`
          : "";

      setFeedback({
        tone: conflictCount > 0 ? "warning" : result.updated > 0 ? "success" : "info",
        message: `${parts.join(", ") || "Nothing changed"}.${conflictSuffix}`,
        conflicts: result.conflicts || [],
      });
      setSelectedIds([]);
      await onResolved?.();
    } catch (err) {
      setFeedback({
        tone: "error",
        message: parseApiError(err, "Failed to update unfinished tasks.")
          .message,
      });
    } finally {
      inFlightRef.current = false;
      setBusyAction("");
    }
  }

  return (
    <section className="rounded-xl border border-amber-300 bg-amber-50/60 p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-amber-950">
            Unfinished from earlier days ({allTasks.length})
          </h2>
          <p className="text-xs text-amber-800">
            Select pending tasks from the last 7 days to reschedule or skip.
          </p>
        </div>

        {allTasks.length > 0 && (
          <button
            type="button"
            onClick={toggleAll}
            className="text-xs font-medium text-amber-900 underline"
          >
            {selectedIds.length === allTasks.length
              ? "Clear selection"
              : "Select all"}
          </button>
        )}
      </div>

      {allTasks.length > 0 && (
        <div className="mt-3 space-y-3">
          {groups.map((group) => (
            <div
              key={group.date}
              className="rounded-lg border border-amber-200/80 bg-white/90"
            >
              <p className="border-b border-amber-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
                {group.date}
              </p>
              <ul className="divide-y divide-slate-100">
                {group.tasks.map((task) => (
                  <li
                    key={task.id}
                    className="flex items-center gap-2.5 px-3 py-2 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(task.id)}
                      disabled={Boolean(busyAction)}
                      onChange={() => toggleTask(task.id)}
                      aria-label={`Select ${task.title}`}
                      className="h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600"
                    />
                    <span className="w-24 shrink-0 text-xs text-slate-500">
                      {task.startTime}–{task.endTime}
                    </span>
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor: task.category?.color || "#6366f1",
                      }}
                      aria-hidden="true"
                    />
                    <span className="truncate font-medium text-slate-900">
                      {task.recurrenceId && (
                        <span
                          className="mr-1 text-xs text-indigo-600"
                          title="Recurring task"
                        >
                          ↻
                        </span>
                      )}
                      {task.title}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={selectedIds.length === 0 || Boolean(busyAction)}
              onClick={() => handleAction("moveToToday")}
              className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busyAction === "moveToToday" ? "Moving..." : "Move to today"}
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0 || Boolean(busyAction)}
              onClick={() => handleAction("moveToTomorrow")}
              className="rounded-md border border-indigo-300 bg-white px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busyAction === "moveToTomorrow"
                ? "Moving..."
                : "Move to tomorrow"}
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0 || Boolean(busyAction)}
              onClick={() => handleAction("skip")}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busyAction === "skip" ? "Skipping..." : "Skip"}
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className={`mt-3 rounded-md border px-3 py-2 text-xs ${
            feedback.tone === "error"
              ? "border-red-200 bg-red-50 text-red-700"
              : feedback.tone === "warning"
                ? "border-amber-300 bg-amber-100 text-amber-950"
                : feedback.tone === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-slate-200 bg-white text-slate-700"
          }`}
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
    </section>
  );
}
