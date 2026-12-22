import {
  GRID_END_HOUR,
  GRID_START_HOUR,
  HOUR_HEIGHT_PX,
  TOTAL_GRID_HEIGHT_PX,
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

  return (
    <div
      onClick={handleGridClick}
      style={{ height: `${TOTAL_GRID_HEIGHT_PX}px` }}
      className={`relative cursor-pointer border-l border-slate-200 transition-colors ${
        isToday ? "bg-indigo-50/35" : "bg-white"
      }`}
    >
      {/* Hour divider lines */}
      {HOURS.map((hour) => (
        <div
          key={hour}
          style={{ height: `${HOUR_HEIGHT_PX}px` }}
          className="border-b border-slate-100"
        />
      ))}

      {/* Red "now" line shown only in today's column */}
      {isToday && <NowLine timezone={timezone} />}

      {/* Task blocks are absolutely positioned inside this relative container */}
      {children}
    </div>
  );
}
