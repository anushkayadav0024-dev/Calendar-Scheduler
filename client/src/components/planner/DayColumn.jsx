import { DateTime } from "luxon";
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
  const weekday = DateTime.fromISO(date).weekday;
  const isWeekend = weekday === 6 || weekday === 7;

  function handleGridClick(e) {
    if (e.target.closest("[data-task-block='true']")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const yOffset = e.clientY - rect.top;
    const { startTime, endTime } = yOffsetToSnappedTime(yOffset);
    onEmptySlotClick?.({ date, startTime, endTime });
  }

  // Solid/near-solid surface: peach tint for today, subtle sky tint for weekends
  const bgClass = isToday
    ? "bg-peach-50/75"
    : isWeekend
      ? "bg-sky-50/75"
      : "bg-white";

  return (
    <div
      onClick={handleGridClick}
      style={{ height: `${TOTAL_GRID_HEIGHT_PX}px` }}
      className={`relative cursor-pointer border-l border-sky-200/70 transition-colors ${bgClass}`}
    >
      {HOURS.map((hour) => (
        <div
          key={hour}
          style={{ height: `${HOUR_HEIGHT_PX}px` }}
          className="border-b border-sky-100/90"
        />
      ))}

      {isToday && <NowLine timezone={timezone} />}
      {children}
    </div>
  );
}
