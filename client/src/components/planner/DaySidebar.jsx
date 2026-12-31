import { useRef, useState } from "react";
import { copyDayApi, moveUnfinishedApi } from "../../api/tasks";
import { parseApiError } from "../../utils/errors";
import { addDays, checkCanMarkDone } from "../../utils/time";
import { Button, Card } from "../ui";
import { CheckIcon, RepeatIcon } from "../ui/Icons";

export default function DaySidebar({
  date,
  todayStr,
  now,
  timezone,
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
      ? "border-coral-300 bg-coral-50 text-coral-900 dark:border-[#7A3948] dark:bg-[#3D1F29] dark:text-[#FF9CAB]"
      : feedback?.tone === "warning"
        ? "border-coral-300 bg-coral-50 text-coral-900 dark:border-[#7A6141] dark:bg-[#332F25] dark:text-[#FBE2BF]"
        : feedback?.tone === "success"
          ? "border-brand-200 bg-brand-50 text-brand-800 dark:border-[#09A1A1]/45 dark:bg-[#09A1A1]/20 dark:text-[#8FE3E3]"
          : "border-sky-200 bg-sky-50 text-ink dark:border-[#30525C] dark:bg-[#224550] dark:text-[#F4F1EA]";

  return (
    <Card solid className="space-y-4 p-5">
      <div>
        <h2 className="font-display text-base font-semibold text-ink-strong dark:text-[#F4F1EA]">
          Tasks for {date}
        </h2>
        <p className="mt-0.5 text-xs text-muted dark:text-[#ACC0D3]">
          {tasks.length} total · {pendingCount} pending
        </p>
      </div>

      {tasks.length === 0 ? (
        <p className="rounded-xl border border-dashed border-sky-300 bg-sky-50/50 px-3 py-6 text-center text-sm text-muted dark:border-[#ACC0D3]/30 dark:bg-[#224550]/50 dark:text-[#ACC0D3]">
          No tasks scheduled for this day.
        </p>
      ) : (
        <ul className="divide-y divide-sky-100 overflow-hidden rounded-xl border border-sky-200 bg-white dark:divide-[#ACC0D3]/12 dark:border-[#30525C] dark:bg-[#1A333A]">
          {tasks.map((task) => {
            const isDone = task.status === "DONE";
            const isSkipped = task.status === "SKIPPED";
            const doneCheck = checkCanMarkDone(task, now, timezone);
            const blocked = !isDone && !doneCheck.allowed;
            return (
              <li
                key={task.id}
                className={`flex items-start gap-2.5 px-3 py-2.5 transition hover:bg-sky-50/70 dark:hover:bg-[#224550] ${
                  isDone || isSkipped ? "opacity-65" : ""
                }`}
              >
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={isDone}
                  disabled={togglingId === task.id || blocked}
                  title={blocked ? doneCheck.reason : undefined}
                  onClick={() => {
                    if (blocked) return;
                    onToggleDone(task);
                  }}
                  aria-label={
                    blocked
                      ? doneCheck.reason
                      : `Mark ${task.title} as ${isDone ? "pending" : "done"}`
                  }
                  className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-md border transition ${
                    blocked
                      ? "cursor-not-allowed border-sky-300 bg-sky-50 text-transparent opacity-60 dark:border-[#30525C] dark:bg-[#1A333A]"
                      : isDone
                        ? "check-pop border-brand-600 bg-brand-600 text-white dark:border-[#09A1A1] dark:bg-[#09A1A1] dark:text-[#0B1F24]"
                        : "cursor-pointer border-steel-500/70 bg-white text-transparent hover:border-brand-600 dark:border-[#628490] dark:bg-[#224550] dark:hover:border-[#09A1A1]"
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
                        backgroundColor: task.category?.color || "#09A1A1",
                      }}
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
                          className="h-3 w-3 shrink-0 text-brand-700 dark:text-[#8FE3E3]"
                          aria-label="Recurring task"
                        />
                      )}
                      <span className="truncate">{task.title}</span>
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs tabular-nums text-muted dark:text-[#ACC0D3]">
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

      <div className="space-y-3 border-t border-sky-100 pt-4 dark:border-[#ACC0D3]/12">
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
            className="block text-xs font-medium text-muted dark:text-[#ACC0D3]"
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
              className="min-w-0 flex-1 rounded-xl border border-sky-300 bg-white px-2.5 py-1.5 text-sm text-ink-strong focus:border-brand-600 focus:ring-2 focus:ring-brand-200 focus:outline-none dark:border-[#628490] dark:bg-[#224550] dark:text-[#F4F1EA] dark:focus:border-[#ACC0D3] dark:focus:ring-[#ACC0D3]/30"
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
