import { useMemo, useRef, useState } from "react";
import { resolveUnfinishedApi } from "../../api/planner";
import { parseApiError } from "../../utils/errors";
import { Button, Card } from "../ui";
import { RepeatIcon, WarningIcon } from "../ui/Icons";

export default function UnfinishedCard({ groups, onResolved }) {
  const allTasks = useMemo(
    () => (groups || []).flatMap((g) => g.tasks),
    [groups]
  );

  const [selectedIds, setSelectedIds] = useState([]);
  const [busyAction, setBusyAction] = useState("");
  const [feedback, setFeedback] = useState(null);
  const inFlightRef = useRef(false);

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
    <Card className="border-peach-400 bg-peach-50/90 p-4 sm:p-5 dark:border-[#7A5432] dark:bg-[#3B281B]/70">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-peach-200 text-ink-strong dark:bg-[#F2B66D]/20 dark:text-[#F2B66D]">
            <WarningIcon className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-display text-sm font-semibold text-ink-strong dark:text-[#FBE0BA]">
              Unfinished from earlier days ({allTasks.length})
            </h2>
            <p className="text-xs text-muted dark:text-[#E2C9A8]">
              Select pending tasks from the last 7 days to reschedule or skip.
            </p>
          </div>
        </div>

        {allTasks.length > 0 && (
          <button
            type="button"
            onClick={toggleAll}
            className="cursor-pointer text-xs font-semibold text-steel-700 underline underline-offset-2 hover:text-ink-strong dark:text-[#DDAEAD] dark:hover:text-[#F7EEE5]"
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
              className="overflow-hidden rounded-xl border border-peach-300/80 bg-white/95 dark:border-[#5D4129] dark:bg-[#28171E]"
            >
              <p className="border-b border-peach-100 bg-peach-50/60 px-3 py-1.5 text-xs font-semibold text-ink dark:border-[#4A2E3A]/65 dark:bg-[#33202A] dark:text-[#FBE0BA]">
                {group.date}
              </p>
              <ul className="divide-y divide-sky-100 dark:divide-[#4A2E3A]/50">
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
                      className="h-4 w-4 shrink-0 rounded border-sky-300 text-brand-600 accent-[#09A1A1] dark:border-[#916878] dark:accent-[#A65F70]"
                    />
                    <span className="w-24 shrink-0 text-xs tabular-nums text-muted dark:text-[#C9A8AA]">
                      {task.startTime}–{task.endTime}
                    </span>
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/10 dark:border-white/20"
                      style={{
                        backgroundColor: task.category?.color || "#A65F70",
                      }}
                      aria-hidden="true"
                    />
                    <span className="flex min-w-0 items-center gap-1 truncate font-medium text-ink-strong dark:text-[#F7EEE5]">
                      {task.recurrenceId && (
                        <RepeatIcon
                          className="h-3 w-3 shrink-0 text-brand-700 dark:text-[#DDAEAD]"
                          aria-label="Recurring task"
                        />
                      )}
                      <span className="truncate">{task.title}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              loading={busyAction === "moveToToday"}
              disabled={selectedIds.length === 0 || Boolean(busyAction)}
              onClick={() => handleAction("moveToToday")}
            >
              Move to today
            </Button>
            <Button
              variant="secondary"
              size="sm"
              loading={busyAction === "moveToTomorrow"}
              disabled={selectedIds.length === 0 || Boolean(busyAction)}
              onClick={() => handleAction("moveToTomorrow")}
            >
              Move to tomorrow
            </Button>
            <Button
              variant="ghost"
              size="sm"
              loading={busyAction === "skip"}
              disabled={selectedIds.length === 0 || Boolean(busyAction)}
              onClick={() => handleAction("skip")}
            >
              Skip
            </Button>
          </div>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className={`mt-3 rounded-xl border px-3 py-2 text-xs ${
            feedback.tone === "error"
              ? "border-coral-300 bg-coral-50 text-coral-900 dark:border-[#7D3A46] dark:bg-[#3A1C23] dark:text-[#FF9E9E]"
              : feedback.tone === "warning"
                ? "border-coral-300 bg-coral-50 text-coral-900 dark:border-[#7A5432] dark:bg-[#3B281B] dark:text-[#FBE0BA]"
                : feedback.tone === "success"
                  ? "border-brand-200 bg-brand-50 text-brand-800 dark:border-[#35695F] dark:bg-[#1B3330] dark:text-[#B8EFE2]"
                  : "border-sky-200 bg-white text-ink dark:border-[#4A2E3A] dark:bg-[#33202A] dark:text-[#F7EEE5]"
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
    </Card>
  );
}
