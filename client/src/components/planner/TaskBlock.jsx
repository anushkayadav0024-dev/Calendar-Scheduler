import { hexToRgba } from "../../utils/time";
import { CheckIcon, RepeatIcon, WarningIcon } from "../ui/Icons";

const FALLBACK_COLOR = "#09A1A1";

export default function TaskBlock({
  layout,
  isFuture,
  onClick,
  onToggleDone,
  toggling,
}) {
  const {
    task,
    colIndex,
    totalColumns,
    hasConflict,
    topPx,
    heightPx,
    clampedStart,
    clampedEnd,
  } = layout;

  const color = task.category?.color || FALLBACK_COLOR;
  const isDone = task.status === "DONE";
  const isSkipped = task.status === "SKIPPED";
  const isCompact = heightPx < 46;

  const widthPct = 100 / totalColumns;
  const leftPct = colIndex * widthPct;

  return (
    <div
      data-task-block="true"
      onClick={(e) => {
        e.stopPropagation();
        onClick?.(task);
      }}
      style={{
        top: `${topPx}px`,
        height: `${heightPx}px`,
        left: `calc(${leftPct}% + 3px)`,
        width: `calc(${widthPct}% - 6px)`,
        backgroundColor: hexToRgba(color, isSkipped ? 0.08 : 0.14),
        borderLeftColor: hasConflict ? "#C93A54" : color,
      }}
      title={`${task.title} (${task.startTime}–${task.endTime})${
        isDone ? " — Done" : isSkipped ? " — Skipped" : ""
      }${hasConflict ? " — Warning: overlaps with another task" : ""}`}
      className={`group absolute z-10 cursor-pointer overflow-hidden rounded-xl border border-l-4 px-2 py-1 text-left shadow-xs transition duration-150 hover:z-20 hover:-translate-y-0.5 hover:shadow-(--shadow-lift) ${
        hasConflict ? "border-coral-300" : "border-sky-200/70"
      } ${isDone ? "opacity-65" : isSkipped ? "border-dashed opacity-55" : ""}`}
    >
      <div className="flex items-start justify-between gap-1">
        <div className="flex min-w-0 items-start gap-1.5">
          {onToggleDone && (
            <button
              type="button"
              disabled={toggling || isFuture}
              onClick={(e) => {
                e.stopPropagation();
                if (isFuture) return;
                onToggleDone(task);
              }}
              title={
                isFuture
                  ? "You can mark this done on the day"
                  : isDone
                    ? "Mark as pending"
                    : "Mark as done"
              }
              aria-label={
                isFuture
                  ? "You can mark this done on the day"
                  : isDone
                    ? "Mark as pending"
                    : "Mark as done"
              }
              className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-md border transition ${
                isFuture
                  ? "cursor-not-allowed border-sky-300 bg-sky-50 text-transparent opacity-65"
                  : isDone
                    ? "check-pop border-brand-600 bg-brand-600 text-white"
                    : "cursor-pointer border-steel-500/70 bg-white/90 text-transparent hover:border-brand-600"
              }`}
            >
              <CheckIcon className="h-2.5 w-2.5" />
            </button>
          )}
          <span
            className={`flex min-w-0 items-center gap-1 truncate text-xs font-semibold leading-tight text-ink-strong transition ${
              isDone ? "line-through decoration-muted/70" : ""
            }`}
          >
            {clampedStart && <span aria-hidden="true">↑</span>}
            {task.recurrenceId && (
              <RepeatIcon
                className="h-3 w-3 shrink-0 text-brand-700"
                aria-label="Recurring task"
              />
            )}
            <span className="truncate">{task.title}</span>
            {clampedEnd && <span aria-hidden="true">↓</span>}
          </span>
        </div>

        {hasConflict && (
          <span
            className="mt-0.5 inline-flex shrink-0 items-center gap-0.5 rounded-full bg-coral-50 px-1 py-0.5 text-coral-900 ring-1 ring-coral-300"
            title="Time conflict: overlaps with another task"
            aria-label="Time conflict warning"
          >
            <WarningIcon className="h-3 w-3" />
          </span>
        )}
      </div>

      {!isCompact && (
        <p className="mt-0.5 truncate pl-[22px] text-[11px] font-medium tabular-nums text-muted">
          {task.startTime}–{task.endTime}
          {isDone ? " · Done" : isSkipped ? " · Skipped" : ""}
        </p>
      )}
    </div>
  );
}
