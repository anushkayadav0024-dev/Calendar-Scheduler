import { useEffect, useMemo, useRef, useState } from "react";

const FALLBACK_TIMEZONES = [
  "UTC",
  "Asia/Kolkata",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Europe/Paris",
  "Asia/Dubai",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
];

function getAllTimezones() {
  if (typeof Intl.supportedValuesOf === "function") {
    const zones = Intl.supportedValuesOf("timeZone");
    return zones.includes("UTC") ? zones : ["UTC", ...zones];
  }
  return FALLBACK_TIMEZONES;
}

// Searchable dropdown of IANA timezones with zero external dependencies
export default function TimezoneSelect({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef(null);

  const allZones = useMemo(() => getAllTimezones(), []);

  const filteredZones = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return allZones;
    return allZones.filter((zone) => zone.toLowerCase().includes(normalized));
  }, [allZones, query]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function handleSelect(zone) {
    onChange(zone);
    setQuery("");
    setOpen(false);
  }

  return (
    <div ref={containerRef} className="relative w-full max-w-sm">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-sky-300 bg-white px-3 py-2 text-left text-sm text-ink-strong shadow-xs transition hover:border-steel-500 focus:border-brand-600 focus:ring-2 focus:ring-brand-200 focus:outline-none dark:border-[#916878] dark:bg-[#33202A] dark:text-[#F7EEE5] dark:shadow-none dark:hover:border-[#DDAEAD] dark:focus:border-[#DDAEAD] dark:focus:ring-[#DDAEAD]/30"
      >
        <span className="truncate">{value || "Select timezone"}</span>
        <span className="ml-2 text-xs text-muted dark:text-[#C9A8AA]">
          {open ? "▲" : "▼"}
        </span>
      </button>

      {open && (
        <div className="absolute z-30 mt-1 w-full rounded-xl border border-sky-200 bg-white shadow-(--shadow-lift) dark:border-[#4A2E3A] dark:bg-[#33202A] dark:shadow-none">
          <div className="border-b border-sky-100 p-2 dark:border-[#4A2E3A]/65">
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") setOpen(false);
              }}
              placeholder="Search timezones (e.g. Kolkata, New York)..."
              className="w-full rounded-lg border border-sky-300 bg-white px-2.5 py-1.5 text-sm text-ink-strong placeholder:text-muted-light focus:border-brand-600 focus:ring-2 focus:ring-brand-200 focus:outline-none dark:border-[#916878] dark:bg-[#28171E] dark:text-[#F7EEE5] dark:placeholder:text-[#9E7E82] dark:focus:border-[#DDAEAD] dark:focus:ring-[#DDAEAD]/30"
            />
          </div>

          <ul
            role="listbox"
            className="max-h-56 overflow-y-auto py-1 text-sm"
          >
            {filteredZones.length === 0 ? (
              <li className="px-3 py-2 text-muted dark:text-[#C9A8AA]">
                No matching timezones
              </li>
            ) : (
              filteredZones.map((zone) => (
                <li key={zone}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={zone === value}
                    onClick={() => handleSelect(zone)}
                    className={`w-full cursor-pointer px-3 py-1.5 text-left transition hover:bg-brand-50 hover:text-brand-800 dark:hover:bg-[#713B4B]/60 dark:hover:text-[#F7EEE5] ${
                      zone === value
                        ? "bg-brand-50 font-medium text-brand-800 dark:bg-[#713B4B] dark:text-[#F7EEE5]"
                        : "text-ink dark:text-[#F7EEE5]"
                    }`}
                  >
                    {zone}
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
