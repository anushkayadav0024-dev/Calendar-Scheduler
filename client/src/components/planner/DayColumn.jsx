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
  isPast = false,
  isHighlighted = false,
  timezone,
  onEmptySlotClick,
  children,
}) {
  const weekday = DateTime.fromISO(date).weekday;
  const isWeekend = weekday === 6 || weekday === 7;

  function handleGridClick(e) {
    if (e.target.closest("[data-task-block='true']")) return;
    if (isPast) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const yOffset = e.clientY - rect.top;
    const { startTime, endTime } = yOffsetToSnappedTime(yOffset);
    onEmptySlotClick?.({ date, startTime, endTime });
  }

  // Solid/near-solid surface: peach tint for today, faint steel tint for weekends, dimmed hatch for past
  const bgClass = isPast
    ? "past-day-hatch bg-sky-50/60 dark:bg-[#12242A]"
    : isToday
      ? "bg-peach-50/75 dark:bg-[#F6C992]/[0.09]"
      : isWeekend
        ? "bg-sky-50/75 dark:bg-[#5484A4]/[0.09]"
        : "bg-white dark:bg-[#1A333A]";

  return (
    <div
      data-date={date}
      onClick={handleGridClick}
      title={isPast ? "Past days can't be planned" : undefined}
      style={{ height: `${TOTAL_GRID_HEIGHT_PX}px` }}
      className={`relative border-l border-sky-200/70 transition-colors dark:border-[#ACC0D3]/12 ${
        isPast ? "cursor-not-allowed" : "cursor-pointer"
      } ${bgClass} ${isHighlighted ? "col-flash" : ""}`}
    >
      {HOURS.map((hour) => (
        <div
          key={hour}
          style={{ height: `${HOUR_HEIGHT_PX}px` }}
          className="border-b border-sky-100/90 dark:border-[#ACC0D3]/12"
        />
      ))}

      {isToday && <NowLine timezone={timezone} />}
      {children}
    </div>
  );
}
