import { useEffect, useRef } from "react";
import { DateTime } from "luxon";
import {
  GRID_END_HOUR,
  GRID_START_HOUR,
  GRID_START_MIN,
  HOUR_HEIGHT_PX,
  TOTAL_GRID_HEIGHT_PX,
  formatDayHeader,
  getCurrentMinutes,
  isPastDate,
} from "../../utils/time";
import DayColumn from "./DayColumn";

const HOURS = Array.from(
  { length: GRID_END_HOUR - GRID_START_HOUR },
  (_, i) => GRID_START_HOUR + i
);

export default function WeekGrid({
  dates,
  todayStr,
  timezone,
  scrollKey,
  highlightedDate,
  earliestTaskMin,
  readyToScroll,
  onEmptySlotClick,
  renderDayContent,
}) {
  const isSingleDay = dates.length === 1;
  const scrollContainerRef = useRef(null);
  const lastScrollKeyRef = useRef(null);

  useEffect(() => {
    if (!highlightedDate || !scrollContainerRef.current) return;
    const colEl = scrollContainerRef.current.querySelector(
      `[data-date="${highlightedDate}"]`
    );
    colEl?.scrollIntoView({
      behavior: "smooth",
      inline: "center",
      block: "nearest",
    });
  }, [highlightedDate]);

  useEffect(() => {
    if (!readyToScroll || !scrollContainerRef.current) return;
    if (lastScrollKeyRef.current === scrollKey) return;
    lastScrollKeyRef.current = scrollKey;

    const includesToday = dates.includes(todayStr);
    let targetMinutes;
    if (includesToday) {
      targetMinutes = getCurrentMinutes(timezone) - 60;
    } else if (earliestTaskMin !== null && earliestTaskMin !== undefined) {
      targetMinutes = earliestTaskMin - 30;
    } else {
      targetMinutes = 8 * 60;
    }

    const rawTop = ((targetMinutes - GRID_START_MIN) / 60) * HOUR_HEIGHT_PX;
    scrollContainerRef.current.scrollTop = Math.max(
      0,
      Math.min(rawTop, TOTAL_GRID_HEIGHT_PX)
    );
  }, [readyToScroll, scrollKey, dates, todayStr, timezone, earliestTaskMin]);

  return (
    <div className="overflow-hidden rounded-2xl border border-sky-200 bg-white shadow-(--shadow-soft) dark:border-[#4A2E3A] dark:bg-[#28171E] dark:shadow-none">
      <div ref={scrollContainerRef} className="max-h-[70vh] overflow-auto">
        <div className={isSingleDay ? "min-w-0" : "min-w-[820px]"}>
          {/* Sticky day header row */}
          <div
            className="sticky top-0 z-30 grid border-b border-sky-200 bg-white/95 backdrop-blur-sm dark:border-[#4A2E3A] dark:bg-[#28171E]"
            style={{
              gridTemplateColumns: `64px repeat(${dates.length}, minmax(0, 1fr))`,
            }}
          >
            <div className="flex items-center justify-end border-r border-sky-100 px-2.5 py-2.5 text-[11px] font-medium text-muted dark:border-[#4A2E3A]/65 dark:text-[#C9A8AA]">
              Time
            </div>
            {dates.map((date) => {
              const isToday = date === todayStr;
              const isPast = isPastDate(date, todayStr);
              const isHighlighted = date === highlightedDate;
              const weekday = DateTime.fromISO(date).weekday;
              const isWeekend = weekday === 6 || weekday === 7;
              const header = formatDayHeader(date);
              return (
                <div
                  key={date}
                  className={`border-l border-sky-200/70 px-2 py-2.5 text-center dark:border-[#4A2E3A]/65 ${
                    isPast
                      ? "past-day-hatch bg-sky-50/60 opacity-75 dark:bg-[#1E1217]"
                      : isToday
                        ? "bg-peach-100/80 dark:bg-[#F2B66D]/12"
                        : isWeekend
                          ? "bg-sky-50/90 dark:bg-[#713B4B]/12"
                          : "bg-white dark:bg-[#28171E]"
                  } ${isHighlighted ? "col-flash" : ""}`}
                >
                  <p
                    className={`text-[11px] font-semibold uppercase tracking-wide ${
                      isToday
                        ? "text-ink-strong dark:text-[#F2B66D]"
                        : "text-muted dark:text-[#C9A8AA]"
                    }`}
                  >
                    {header.shortDay}
                  </p>
                  <p
                    className={`mx-auto mt-1 flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold ${
                      isToday
                        ? "bg-brand-600 text-white shadow-xs dark:bg-[#713B4B] dark:text-[#F7EEE5] dark:shadow-none dark:ring-1 dark:ring-[#F2B66D]/60"
                        : "text-ink-strong dark:text-[#F7EEE5]"
                    }`}
                  >
                    {header.dayNum}
                  </p>
                </div>
              );
            })}
          </div>

          <div
            className="grid"
            style={{
              gridTemplateColumns: `64px repeat(${dates.length}, minmax(0, 1fr))`,
            }}
          >
            {/* Readable left time axis (06:00 - 24:00) */}
            <div
              style={{ height: `${TOTAL_GRID_HEIGHT_PX}px` }}
              className="relative border-r border-sky-100 bg-sky-50/50 dark:border-[#4A2E3A]/65 dark:bg-[#23141A]"
            >
              {HOURS.map((hour, index) => (
                <div
                  key={hour}
                  style={{ height: `${HOUR_HEIGHT_PX}px` }}
                  className="relative pr-2.5 text-right"
                >
                  <span
                    className={`text-[11px] font-medium tabular-nums text-muted dark:text-[#C9A8AA] ${
                      index === 0 ? "block pt-0.5" : "relative -top-2 inline-block"
                    }`}
                  >
                    {String(hour).padStart(2, "0")}:00
                  </span>
                </div>
              ))}
            </div>

            {dates.map((date) => (
              <DayColumn
                key={date}
                date={date}
                isToday={date === todayStr}
                isPast={isPastDate(date, todayStr)}
                isHighlighted={date === highlightedDate}
                timezone={timezone}
                onEmptySlotClick={onEmptySlotClick}
              >
                {renderDayContent ? renderDayContent(date) : null}
              </DayColumn>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
