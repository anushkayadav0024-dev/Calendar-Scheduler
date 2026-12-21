import {
  GRID_END_HOUR,
  GRID_START_HOUR,
  HOUR_HEIGHT_PX,
  TOTAL_GRID_HEIGHT_PX,
  formatDayHeader,
} from "../../utils/time";
import DayColumn from "./DayColumn";

const HOURS = Array.from(
  { length: GRID_END_HOUR - GRID_START_HOUR },
  (_, i) => GRID_START_HOUR + i
);

export default function WeekGrid({
  dates,
  todayStr,
  onEmptySlotClick,
  renderDayContent,
}) {
  const isSingleDay = dates.length === 1;

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      {/* Vertical scroll inside the calendar; horizontal scroll below md for Week view */}
      <div className="max-h-[70vh] overflow-auto">
        <div className={isSingleDay ? "min-w-0" : "min-w-[820px]"}>
          {/* Sticky day header row */}
          <div
            className="sticky top-0 z-30 grid border-b border-slate-200 bg-white/95 backdrop-blur"
            style={{
              gridTemplateColumns: `60px repeat(${dates.length}, minmax(0, 1fr))`,
            }}
          >
            <div className="border-r border-slate-100 px-2 py-2.5 text-right text-[11px] font-medium text-slate-400">
              Time
            </div>
            {dates.map((date) => {
              const isToday = date === todayStr;
              const header = formatDayHeader(date);
              return (
                <div
                  key={date}
                  className={`border-l border-slate-200 px-2 py-2 text-center ${
                    isToday ? "bg-indigo-50/70" : ""
                  }`}
                >
                  <p
                    className={`text-xs font-medium uppercase tracking-wide ${
                      isToday ? "text-indigo-600" : "text-slate-500"
                    }`}
                  >
                    {header.shortDay}
                  </p>
                  <p
                    className={`mx-auto mt-0.5 flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold ${
                      isToday
                        ? "bg-indigo-600 text-white"
                        : "text-slate-800"
                    }`}
                  >
                    {header.dayNum}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Time labels + Day columns */}
          <div
            className="grid"
            style={{
              gridTemplateColumns: `60px repeat(${dates.length}, minmax(0, 1fr))`,
            }}
          >
            {/* Left time axis (06:00 - 24:00) */}
            <div
              style={{ height: `${TOTAL_GRID_HEIGHT_PX}px` }}
              className="relative border-r border-slate-100 bg-slate-50/60"
            >
              {HOURS.map((hour, index) => (
                <div
                  key={hour}
                  style={{ height: `${HOUR_HEIGHT_PX}px` }}
                  className="relative pr-2 text-right"
                >
                  <span
                    className={`text-[11px] font-medium text-slate-400 ${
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
