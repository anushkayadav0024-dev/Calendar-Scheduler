import { hexToRgba } from "../../utils/time";

const FALLBACK_COLOR = "#6366f1";

export default function TaskBlock({
  layout,
  isFuture,
  outsideAvailability,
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
  const isCompact = heightPx < 44;

  // Split column width equally among mutually overlapping tasks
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
        left: `calc(${leftPct}% + 2px)`,
        width: `calc(${widthPct}% - 4px)`,
        backgroundColor: hexToRgba(color, isSkipped ? 0.08 : 0.14),
        borderLeftColor: color,
      }}
      title={`${task.title} (${task.startTime}–${task.endTime})${
        hasConflict ? " — Overlaps with another task" : ""
      }${outsideAvailability ? " — Outside your study hours" : ""}`}
      className={`group absolute z-10 cursor-pointer overflow-hidden rounded-md border border-l-4 border-slate-200/80 px-2 py-1 text-left shadow-xs transition hover:z-20 hover:shadow-md ${
        isDone ? "opacity-60" : isSkipped ? "border-dashed opacity-50" : ""
      }`}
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
              className={`mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border text-[9px] transition ${
                isFuture
                  ? "cursor-not-allowed border-slate-300 bg-slate-100 text-transparent opacity-60"
                  : isDone
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-slate-400 bg-white/80 text-transparent hover:border-slate-600 group-hover:opacity-100 sm:opacity-70"
              }`}
            >
              ✓
            </button>
          )}
          <span
            className={`truncate text-xs font-semibold leading-tight text-slate-900 ${
              isDone ? "line-through" : ""
            }`}
          >
            {clampedStart ? "↑ " : ""}
            {task.recurrenceId && (
              <span
                className="mr-1 text-[10px] text-indigo-600"
                title="Recurring task"
                aria-label="Recurring"
              >
                ↻
              </span>
            )}
            {task.title}
            {clampedEnd ? " ↓" : ""}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          {outsideAvailability && (
            <span
              className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-amber-500 text-[10px] font-bold text-white"
              title="Outside your study hours"
              aria-label="Outside study hours"
            >
              ⏱
            </span>
          )}
          {hasConflict && (
            <span
              className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white"
              title="Overlaps with another task"
              aria-label="Time conflict"
            >
              !
            </span>
          )}
        </div>
      </div>

      {!isCompact && (
        <p className="mt-0.5 truncate pl-5 text-[11px] font-medium text-slate-600">
          {task.startTime}–{task.endTime}
        </p>
      )}
    </div>
  );
}
