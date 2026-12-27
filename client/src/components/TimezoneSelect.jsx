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
        className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-sky-300 bg-white px-3 py-2 text-left text-sm text-ink-strong shadow-xs transition hover:border-steel-500 focus:border-brand-600 focus:ring-2 focus:ring-brand-200 focus:outline-none dark:border-[#628490] dark:bg-[#224550] dark:text-[#F4F1EA] dark:shadow-none dark:hover:border-[#ACC0D3] dark:focus:border-[#ACC0D3] dark:focus:ring-[#ACC0D3]/30"
      >
        <span className="truncate">{value || "Select timezone"}</span>
        <span className="ml-2 text-xs text-muted dark:text-[#ACC0D3]">
          {open ? "▲" : "▼"}
        </span>
      </button>

      {open && (
        <div className="absolute z-30 mt-1 w-full rounded-xl border border-sky-200 bg-white shadow-(--shadow-lift) dark:border-[#30525C] dark:bg-[#224550] dark:shadow-none">
          <div className="border-b border-sky-100 p-2 dark:border-[#ACC0D3]/12">
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") setOpen(false);
              }}
              placeholder="Search timezones (e.g. Kolkata, New York)..."
              className="w-full rounded-lg border border-sky-300 bg-white px-2.5 py-1.5 text-sm text-ink-strong placeholder:text-muted-light focus:border-brand-600 focus:ring-2 focus:ring-brand-200 focus:outline-none dark:border-[#628490] dark:bg-[#1A333A] dark:text-[#F4F1EA] dark:placeholder:text-[#9AB3C0] dark:focus:border-[#ACC0D3] dark:focus:ring-[#ACC0D3]/30"
            />
          </div>

          <ul
            role="listbox"
            className="max-h-56 overflow-y-auto py-1 text-sm"
          >
            {filteredZones.length === 0 ? (
              <li className="px-3 py-2 text-muted dark:text-[#ACC0D3]">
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
                    className={`w-full cursor-pointer px-3 py-1.5 text-left transition hover:bg-brand-50 hover:text-brand-800 dark:hover:bg-[#09A1A1]/20 dark:hover:text-[#8FE3E3] ${
                      zone === value
                        ? "bg-brand-50 font-medium text-brand-800 dark:bg-[#09A1A1]/20 dark:text-[#8FE3E3]"
                        : "text-ink dark:text-[#F4F1EA]"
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
