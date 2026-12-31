import { useEffect, useState } from "react";
import { DateTime } from "luxon";

function getNowInZone(timezone) {
  const dt = timezone ? DateTime.now().setZone(timezone) : DateTime.local();
  return dt.isValid ? dt : DateTime.local();
}

function minuteKey(dt) {
  return `${dt.toISODate()}T${String(dt.hour).padStart(2, "0")}:${String(
    dt.minute
  ).padStart(2, "0")}`;
}

/**
 * Shared clock hook in the user's timezone.
 * Polls every 30 seconds and on tab visibilitychange, updating React state
 * ONLY when the calendar minute actually changes.
 */
export function useNowClock(timezone) {
  const [now, setNow] = useState(() => getNowInZone(timezone));

  useEffect(() => {
    const sync = () => {
      const next = getNowInZone(timezone);
      setNow((prev) => (minuteKey(prev) === minuteKey(next) ? prev : next));
    };

    sync();
    const interval = setInterval(sync, 30 * 1000);
    const handleVisibility = () => {
      if (document.visibilityState === "visible") sync();
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [timezone]);

  return now;
}
