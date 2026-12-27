import { Button } from "../ui";
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon } from "../ui/Icons";

const VIEW_OPTIONS = [
  { key: "rolling", label: "7 days" },
  { key: "week", label: "Week" },
  { key: "day", label: "Day" },
];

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
        <div className="inline-flex overflow-hidden rounded-xl border border-sky-200 bg-white/95 shadow-xs dark:border-[#4A2E3A] dark:bg-[#28171E] dark:shadow-none">
          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous"
            className="flex cursor-pointer items-center border-r border-sky-100 px-2.5 py-2 text-ink transition hover:bg-sky-50 dark:border-[#4A2E3A]/65 dark:text-[#DDAEAD] dark:hover:bg-[#33202A] dark:hover:text-[#F7EEE5]"
          >
            <ChevronLeftIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onToday}
            className="cursor-pointer border-r border-sky-100 px-3 py-1.5 text-sm font-medium text-ink transition hover:bg-peach-50 hover:text-ink-strong dark:border-[#4A2E3A]/65 dark:text-[#F7EEE5] dark:hover:bg-[#F2B66D]/12 dark:hover:text-[#FBE0BA]"
          >
            Today
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label="Next"
            className="flex cursor-pointer items-center px-2.5 py-2 text-ink transition hover:bg-sky-50 dark:text-[#DDAEAD] dark:hover:bg-[#33202A] dark:hover:text-[#F7EEE5]"
          >
            <ChevronRightIcon className="h-4 w-4" />
          </button>
        </div>

        <h2 className="font-display text-lg font-semibold text-ink-strong sm:text-xl dark:text-[#F7EEE5]">
          {label}
        </h2>
      </div>

      <div className="flex items-center gap-2.5">
        <div
          className="inline-flex rounded-xl border border-sky-200 bg-sky-50/90 p-1 shadow-xs dark:border-[#4A2E3A] dark:bg-[#28171E] dark:shadow-none"
          role="group"
          aria-label="Calendar view"
        >
          {VIEW_OPTIONS.map(({ key, label: modeLabel }) => {
            const active = view === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onViewChange(key)}
                className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold transition duration-150 ${
                  active
                    ? "bg-white text-brand-800 shadow-xs ring-1 ring-sky-200 dark:bg-[#713B4B] dark:text-[#F7EEE5] dark:shadow-none dark:ring-[#8D4E61]"
                    : "text-muted hover:text-ink-strong dark:text-[#C9A8AA] dark:hover:text-[#F7EEE5]"
                }`}
              >
                {modeLabel}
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
