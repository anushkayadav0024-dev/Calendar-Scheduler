import { useRef, useState } from "react";
import { copyDayApi, moveUnfinishedApi } from "../../api/tasks";
import { parseApiError } from "../../utils/errors";
import { addDays } from "../../utils/time";
import { Button, Card } from "../ui";
import { CheckIcon, RepeatIcon } from "../ui/Icons";

export default function DaySidebar({
  date,
  todayStr,
  isFuture,
  tasks,
  onTaskClick,
  onToggleDone,
  togglingId,
  onActionComplete,
}) {
  const tomorrow = addDays(date, 1);
  const moveTarget = todayStr && tomorrow < todayStr ? todayStr : tomorrow;
  const moveLabel =
    moveTarget === todayStr ? "Move unfinished to today" : "Move unfinished to tomorrow";
  const [copyDate, setCopyDate] = useState(moveTarget);
  const [busyAction, setBusyAction] = useState("");
  const [feedback, setFeedback] = useState(null);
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
        toDate: moveTarget,
      });
      const movedCount = result.moved ?? result.movedTasks.length;
      const skippedCount = result.skipped ?? 0;
      const conflictCount = result.conflicts.length;

      if (movedCount === 0 && skippedCount === 0) {
        setFeedback({ tone: "info", message: "No pending tasks to move." });
      } else {
        const parts = [];
        if (movedCount > 0) {
          parts.push(
            `Moved ${movedCount} unfinished ${
              movedCount === 1 ? "task" : "tasks"
            } to ${moveTarget}`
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
        setFeedback({ tone: "info", message: "No tasks on this day to copy." });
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
      ? "border-coral-300 bg-coral-50 text-coral-900 dark:border-[#7D3A46] dark:bg-[#3A1C23] dark:text-[#FF9E9E]"
      : feedback?.tone === "warning"
        ? "border-coral-300 bg-coral-50 text-coral-900 dark:border-[#7A5432] dark:bg-[#3B281B] dark:text-[#FBE0BA]"
        : feedback?.tone === "success"
          ? "border-brand-200 bg-brand-50 text-brand-800 dark:border-[#35695F] dark:bg-[#1B3330] dark:text-[#B8EFE2]"
          : "border-sky-200 bg-sky-50 text-ink dark:border-[#4A2E3A] dark:bg-[#33202A] dark:text-[#F7EEE5]";

  return (
    <Card solid className="space-y-4 p-5">
      <div>
        <h2 className="font-display text-base font-semibold text-ink-strong dark:text-[#F7EEE5]">
          Tasks for {date}
        </h2>
        <p className="mt-0.5 text-xs text-muted dark:text-[#C9A8AA]">
          {tasks.length} total · {pendingCount} pending
        </p>
      </div>

      {tasks.length === 0 ? (
        <p className="rounded-xl border border-dashed border-sky-300 bg-sky-50/50 px-3 py-6 text-center text-sm text-muted dark:border-[#DDAEAD]/35 dark:bg-[#33202A]/50 dark:text-[#C9A8AA]">
          No tasks scheduled for this day.
        </p>
      ) : (
        <ul className="divide-y divide-sky-100 overflow-hidden rounded-xl border border-sky-200 bg-white dark:divide-[#4A2E3A]/55 dark:border-[#4A2E3A] dark:bg-[#28171E]">
          {tasks.map((task) => {
            const isDone = task.status === "DONE";
            const isSkipped = task.status === "SKIPPED";
            return (
              <li
                key={task.id}
                className={`flex items-start gap-2.5 px-3 py-2.5 transition hover:bg-sky-50/70 dark:hover:bg-[#33202A] ${
                  isDone || isSkipped ? "opacity-65" : ""
                }`}
              >
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={isDone}
                  disabled={togglingId === task.id || isFuture}
                  title={
                    isFuture ? "You can mark this done on the day" : undefined
                  }
                  onClick={() => {
                    if (isFuture) return;
                    onToggleDone(task);
                  }}
                  aria-label={
                    isFuture
                      ? "You can mark this done on the day"
                      : `Mark ${task.title} as ${isDone ? "pending" : "done"}`
                  }
                  className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-md border transition ${
                    isFuture
                      ? "cursor-not-allowed border-sky-300 bg-sky-50 text-transparent opacity-60 dark:border-[#5D3F4C] dark:bg-[#28171E]"
                      : isDone
                        ? "check-pop border-brand-600 bg-brand-600 text-white dark:border-[#6FCDB8] dark:bg-[#6FCDB8] dark:text-[#1E1217]"
                        : "cursor-pointer border-steel-500/70 bg-white text-transparent hover:border-brand-600 dark:border-[#916878] dark:bg-[#33202A] dark:hover:border-[#6FCDB8]"
                  }`}
                >
                  <CheckIcon className="h-2.5 w-2.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onTaskClick(task)}
                  className="min-w-0 flex-1 cursor-pointer text-left"
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/10 dark:border-white/20"
                      style={{
                        backgroundColor: task.category?.color || "#A65F70",
                      }}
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
                          className="h-3 w-3 shrink-0 text-brand-700 dark:text-[#DDAEAD]"
                          aria-label="Recurring task"
                        />
                      )}
                      <span className="truncate">{task.title}</span>
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs tabular-nums text-muted dark:text-[#C9A8AA]">
                    {task.startTime}–{task.endTime}
                    {task.category ? ` · ${task.category.name}` : ""}
                    {isSkipped ? " · Skipped" : isDone ? " · Done" : ""}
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
          className={`rounded-xl border px-3 py-2 text-xs ${feedbackStyle}`}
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

      <div className="space-y-3 border-t border-sky-100 pt-4 dark:border-[#4A2E3A]/65">
        <Button
          variant="peach"
          className="w-full"
          loading={busyAction === "move"}
          disabled={Boolean(busyAction)}
          onClick={handleMoveUnfinished}
        >
          {busyAction === "move" ? "Moving..." : moveLabel}
        </Button>

        <form onSubmit={handleCopyDay} className="space-y-2">
          <label
            htmlFor="copy-day-date"
            className="block text-xs font-medium text-muted dark:text-[#C9A8AA]"
          >
            Copy this day to...
          </label>
          <div className="flex gap-2">
            <input
              id="copy-day-date"
              type="date"
              required
              min={todayStr || undefined}
              value={copyDate}
              onChange={(e) => setCopyDate(e.target.value)}
              className="min-w-0 flex-1 rounded-xl border border-sky-300 bg-white px-2.5 py-1.5 text-sm text-ink-strong focus:border-brand-600 focus:ring-2 focus:ring-brand-200 focus:outline-none dark:border-[#916878] dark:bg-[#33202A] dark:text-[#F7EEE5] dark:focus:border-[#DDAEAD] dark:focus:ring-[#DDAEAD]/30"
            />
            <Button
              type="submit"
              variant="secondary"
              loading={busyAction === "copy"}
              disabled={Boolean(busyAction)}
            >
              Copy
            </Button>
          </div>
        </form>
      </div>
    </Card>
  );
}
