import { useTheme } from "../../hooks/useTheme";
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
  const { isDark } = useTheme();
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

  const bgAlpha = isDark ? (isSkipped ? 0.12 : 0.22) : isSkipped ? 0.08 : 0.14;
  const hoverAlpha = isDark ? (isSkipped ? 0.18 : 0.31) : isSkipped ? 0.08 : 0.14;
  const conflictBorder = isDark ? "#FF7B7B" : "#C93A54";

  return (
    <div
      data-task-block="true"
      onClick={(e) => {
        e.stopPropagation();
        onClick?.(task);
      }}
      onMouseEnter={(e) => {
        if (isDark) {
          e.currentTarget.style.backgroundColor = hexToRgba(color, hoverAlpha);
        }
      }}
      onMouseLeave={(e) => {
        if (isDark) {
          e.currentTarget.style.backgroundColor = hexToRgba(color, bgAlpha);
        }
      }}
      style={{
        top: `${topPx}px`,
        height: `${heightPx}px`,
        left: `calc(${leftPct}% + 3px)`,
        width: `calc(${widthPct}% - 6px)`,
        backgroundColor: hexToRgba(color, bgAlpha),
        borderLeftColor: hasConflict ? conflictBorder : color,
      }}
      title={`${task.title} (${task.startTime}–${task.endTime})${
        isDone ? " — Done" : isSkipped ? " — Skipped" : ""
      }${hasConflict ? " — Warning: overlaps with another task" : ""}`}
      className={`group absolute z-10 cursor-pointer overflow-hidden rounded-xl border border-l-4 px-2 py-1 text-left shadow-xs transition duration-150 hover:z-20 hover:-translate-y-0.5 hover:shadow-(--shadow-lift) dark:shadow-none ${
        hasConflict
          ? "border-coral-300 dark:border-[#FF7B7B]/75"
          : "border-sky-200/70 dark:border-[#4A2E3A]/85"
      } ${isDone ? "opacity-70" : isSkipped ? "border-dashed opacity-55" : ""}`}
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
                  ? "cursor-not-allowed border-sky-300 bg-sky-50 text-transparent opacity-65 dark:border-[#5D3F4C] dark:bg-[#28171E]"
                  : isDone
                    ? "check-pop border-brand-600 bg-brand-600 text-white dark:border-[#6FCDB8] dark:bg-[#6FCDB8] dark:text-[#1E1217]"
                    : "cursor-pointer border-steel-500/70 bg-white/90 text-transparent hover:border-brand-600 dark:border-[#916878] dark:bg-[#28171E] dark:hover:border-[#6FCDB8]"
              }`}
            >
              <CheckIcon className="h-2.5 w-2.5" />
            </button>
          )}
          <span
            className={`flex min-w-0 items-center gap-1 truncate text-xs font-semibold leading-tight transition ${
              isDone
                ? "text-ink-strong line-through decoration-muted/70 dark:text-[#C9A8AA] dark:decoration-[#C9A8AA]/80"
                : "text-ink-strong dark:text-[#F7EEE5]"
            }`}
          >
            {clampedStart && <span aria-hidden="true">↑</span>}
            {task.recurrenceId && (
              <RepeatIcon
                className="h-3 w-3 shrink-0 text-brand-700 dark:text-[#DDAEAD]"
                aria-label="Recurring task"
              />
            )}
            <span className="truncate">{task.title}</span>
            {clampedEnd && <span aria-hidden="true">↓</span>}
          </span>
        </div>

        {hasConflict && (
          <span
            className="mt-0.5 inline-flex shrink-0 items-center gap-0.5 rounded-full bg-coral-50 px-1 py-0.5 text-coral-900 ring-1 ring-coral-300 dark:bg-[#3A1C23] dark:text-[#FF9E9E] dark:ring-[#FF7B7B]/70"
            title="Time conflict: overlaps with another task"
            aria-label="Time conflict warning"
          >
            <WarningIcon className="h-3 w-3" />
          </span>
        )}
      </div>

      {!isCompact && (
        <p className="mt-0.5 truncate pl-[22px] text-[11px] font-medium tabular-nums text-muted dark:text-[#E5CFD0]">
          {task.startTime}–{task.endTime}
          {isDone ? " · Done" : isSkipped ? " · Skipped" : ""}
        </p>
      )}
    </div>
  );
}
