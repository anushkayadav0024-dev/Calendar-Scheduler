import { Button } from "../ui";
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon } from "../ui/Icons";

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
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="inline-flex overflow-hidden rounded-xl border border-sky-200 bg-white/95 shadow-xs">
          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous"
            className="flex cursor-pointer items-center border-r border-sky-100 px-2.5 py-2 text-ink transition hover:bg-sky-50"
          >
            <ChevronLeftIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onToday}
            className="cursor-pointer border-r border-sky-100 px-3 py-1.5 text-sm font-medium text-ink transition hover:bg-peach-50 hover:text-ink-strong"
          >
            Today
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label="Next"
            className="flex cursor-pointer items-center px-2.5 py-2 text-ink transition hover:bg-sky-50"
          >
            <ChevronRightIcon className="h-4 w-4" />
          </button>
        </div>

        <h2 className="font-display text-lg font-semibold text-ink-strong sm:text-xl">
          {label}
        </h2>
      </div>

      <div className="flex items-center gap-2.5">
        <div
          className="inline-flex rounded-xl border border-sky-200 bg-sky-50/90 p-1 shadow-xs"
          role="group"
          aria-label="Calendar view"
        >
          {["week", "day"].map((mode) => {
            const active = view === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => onViewChange(mode)}
                className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold capitalize transition duration-150 ${
                  active
                    ? "bg-white text-brand-800 shadow-xs ring-1 ring-sky-200"
                    : "text-muted hover:text-ink-strong"
                }`}
              >
                {mode}
              </button>
            );
          })}
        </div>

        <Button onClick={onNewTask}>
          <PlusIcon className="h-4 w-4" />
          New task
        </Button>
      </div>
    </div>
  );
}
