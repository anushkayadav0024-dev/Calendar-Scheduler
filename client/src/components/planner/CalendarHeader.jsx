export default function CalendarHeader({
  label,
  view,
  onViewChange,
  onPrev,
  onToday,
  onNext,
  onNewTask,
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex overflow-hidden rounded-md border border-slate-300 bg-white">
          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous"
            className="border-r border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            ← Prev
          </button>
          <button
            type="button"
            onClick={onToday}
            className="border-r border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Today
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label="Next"
            className="px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Next →
          </button>
        </div>

        <h1 className="ml-1 text-lg font-semibold text-slate-900 sm:text-xl">
          {label}
        </h1>
      </div>

      <div className="flex items-center gap-2">
        <div
          className="inline-flex overflow-hidden rounded-md border border-slate-300 bg-white"
          role="group"
          aria-label="Calendar view"
        >
          <button
            type="button"
            onClick={() => onViewChange("week")}
            className={`px-3 py-1.5 text-sm font-medium transition ${
              view === "week"
                ? "bg-indigo-600 text-white"
                : "text-slate-700 hover:bg-slate-50"
            }`}
          >
            Week
          </button>
          <button
            type="button"
            onClick={() => onViewChange("day")}
            className={`px-3 py-1.5 text-sm font-medium transition ${
              view === "day"
                ? "bg-indigo-600 text-white"
                : "text-slate-700 hover:bg-slate-50"
            }`}
          >
            Day
          </button>
        </div>

        <button
          type="button"
          onClick={onNewTask}
          className="rounded-md bg-indigo-600 px-3.5 py-1.5 text-sm font-medium text-white transition hover:bg-indigo-700"
        >
          + New task
        </button>
      </div>
    </div>
  );
}
