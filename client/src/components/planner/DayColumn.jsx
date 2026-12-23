import {
  GRID_END_HOUR,
  GRID_END_MIN,
  GRID_START_HOUR,
  GRID_START_MIN,
  HOUR_HEIGHT_PX,
  TOTAL_GRID_HEIGHT_PX,
  timeToMinutes,
  yOffsetToSnappedTime,
} from "../../utils/time";
import NowLine from "./NowLine";

const HOURS = Array.from(
  { length: GRID_END_HOUR - GRID_START_HOUR },
  (_, i) => GRID_START_HOUR + i
);

export default function DayColumn({
  date,
  isToday,
  timezone,
  windows,
  onEmptySlotClick,
  children,
}) {
  function handleGridClick(e) {
    // Only trigger when clicking the empty grid surface, not a task block
    if (e.target.closest("[data-task-block='true']")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const yOffset = e.clientY - rect.top;
    const { startTime, endTime } = yOffsetToSnappedTime(yOffset);
    onEmptySlotClick?.({ date, startTime, endTime });
  }

  const hasWindowsData = Array.isArray(windows);

  return (
    <div
      onClick={handleGridClick}
      style={{ height: `${TOTAL_GRID_HEIGHT_PX}px` }}
      className={`relative cursor-pointer border-l border-slate-200 transition-colors ${
        hasWindowsData
          ? "bg-slate-100/80"
          : isToday
            ? "bg-indigo-50/35"
            : "bg-white"
      }`}
    >
      {/* Free study-hour windows shaded lightly on top of the dimmed outside area (still clickable) */}
      {hasWindowsData &&
        windows.map((win, idx) => {
          const startMin = Math.max(
            timeToMinutes(win.startTime),
            GRID_START_MIN
          );
          const endMin = Math.min(timeToMinutes(win.endTime), GRID_END_MIN);
          if (endMin <= startMin) return null;
          const topPx = ((startMin - GRID_START_MIN) / 60) * HOUR_HEIGHT_PX;
          const heightPx = ((endMin - startMin) / 60) * HOUR_HEIGHT_PX;
          return (
            <div
              key={`${win.startTime}-${win.endTime}-${idx}`}
              style={{ top: `${topPx}px`, height: `${heightPx}px` }}
              className={`pointer-events-none absolute inset-x-0 z-0 ${
                isToday ? "bg-indigo-50/45" : "bg-white"
              }`}
              aria-hidden="true"
            />
          );
        })}

      {/* Hour divider lines */}
      {HOURS.map((hour) => (
        <div
          key={hour}
          style={{ height: `${HOUR_HEIGHT_PX}px` }}
          className="relative z-[1] border-b border-slate-200/70"
        />
      ))}

      {/* Red "now" line shown only in today's column */}
      {isToday && <NowLine timezone={timezone} />}

      {/* Task blocks are absolutely positioned inside this relative container */}
      {children}
    </div>
  );
}
