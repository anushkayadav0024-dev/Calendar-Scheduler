import { DateTime } from "luxon";

export const GRID_START_HOUR = 6; // 06:00
export const GRID_END_HOUR = 24; // 24:00 (midnight)
export const GRID_START_MIN = GRID_START_HOUR * 60;
export const GRID_END_MIN = GRID_END_HOUR * 60;
export const HOUR_HEIGHT_PX = 56;
export const TOTAL_GRID_HEIGHT_PX =
  (GRID_END_HOUR - GRID_START_HOUR) * HOUR_HEIGHT_PX;

export function timeToMinutes(timeStr) {
  if (!timeStr || typeof timeStr !== "string") return 0;
  const [hours, minutes] = timeStr.split(":").map(Number);
  return hours * 60 + minutes;
}

export function minutesToTime(totalMinutes) {
  const clamped = Math.max(0, Math.min(totalMinutes, 23 * 60 + 59));
  const hours = Math.floor(clamped / 60);
  const minutes = clamped % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function getTodayStr(timezone) {
  if (timezone) {
    const dt = DateTime.now().setZone(timezone);
    if (dt.isValid) return dt.toISODate();
  }
  return DateTime.local().toISODate();
}

export function getCurrentMinutes(timezone) {
  const now = timezone ? DateTime.now().setZone(timezone) : DateTime.local();
  const safeNow = now.isValid ? now : DateTime.local();
  return safeNow.hour * 60 + safeNow.minute;
}

export const FUTURE_DONE_MESSAGE =
  "You can only complete tasks scheduled for today or earlier.";

export function isFutureDate(dateStr, todayStr) {
  return Boolean(dateStr && todayStr && dateStr > todayStr);
}

/**
 * Checks whether a task's start moment has arrived in the user's timezone.
 * - date < today -> allowed
 * - date > today -> rejected (FUTURE_DONE_MESSAGE)
 * - date === today -> allowed iff now >= startTime (same minute is allowed)
 */
export function checkCanMarkDone({ date, startTime }, nowDateTime, timezone) {
  if (!date || !startTime) return { allowed: false, reason: FUTURE_DONE_MESSAGE };

  const zone = timezone || "UTC";
  const baseNow = DateTime.isDateTime(nowDateTime)
    ? nowDateTime.setZone(zone)
    : DateTime.now().setZone(zone);
  const now = baseNow.isValid ? baseNow : DateTime.local();
  const today = now.toISODate();

  if (date < today) return { allowed: true, reason: null };
  if (date > today) return { allowed: false, reason: FUTURE_DONE_MESSAGE };

  const nowMinutes = now.hour * 60 + now.minute;
  const startMinutes = timeToMinutes(startTime);
  if (nowMinutes >= startMinutes) return { allowed: true, reason: null };

  return {
    allowed: false,
    reason: `You can mark this task done from ${startTime}.`,
  };
}

export function canMarkDone(task, nowDateTime, timezone) {
  return checkCanMarkDone(task, nowDateTime, timezone).allowed;
}

export function isPastDate(dateStr, todayStr) {
  return Boolean(dateStr && todayStr && dateStr < todayStr);
}

export function getRollingWeekDates(startDateStr) {
  const start = DateTime.fromISO(startDateStr);
  return Array.from({ length: 7 }, (_, i) =>
    start.plus({ days: i }).toFormat("yyyy-MM-dd")
  );
}

// Formats raw minutes as readable hours (e.g. 150 -> "2h 30m", 60 -> "1h", 45 -> "45m", 0 -> "0h")
export function formatDuration(totalMinutes) {
  const mins = Math.max(0, Math.round(Number(totalMinutes) || 0));
  if (mins === 0) return "0h";
  const hours = Math.floor(mins / 60);
  const remainder = mins % 60;
  if (hours === 0) return `${remainder}m`;
  if (remainder === 0) return `${hours}h`;
  return `${hours}h ${remainder}m`;
}

export function getWeekStart(dateStr) {
  // Luxon startOf("week") always starts on Monday (ISO week)
  return DateTime.fromISO(dateStr).startOf("week").toFormat("yyyy-MM-dd");
}

export function getWeekDates(anchorDateStr) {
  const monday = DateTime.fromISO(anchorDateStr).startOf("week");
  return Array.from({ length: 7 }, (_, i) =>
    monday.plus({ days: i }).toFormat("yyyy-MM-dd")
  );
}

export function addDays(dateStr, days) {
  return DateTime.fromISO(dateStr).plus({ days }).toFormat("yyyy-MM-dd");
}

export function formatRangeLabel(dates, view) {
  if (dates.length === 0) return "";
  const first = DateTime.fromISO(dates[0]);
  if (view === "day") {
    return first.toFormat("cccc, LLL d, yyyy");
  }
  const last = DateTime.fromISO(dates[dates.length - 1]);
  if (first.year !== last.year) {
    return `${first.toFormat("LLL d, yyyy")} – ${last.toFormat("LLL d, yyyy")}`;
  }
  if (first.month !== last.month) {
    return `${first.toFormat("LLL d")} – ${last.toFormat("LLL d, yyyy")}`;
  }
  return `${first.toFormat("LLL d")} – ${last.toFormat("d, yyyy")}`;
}

export function formatDayHeader(dateStr) {
  const dt = DateTime.fromISO(dateStr);
  return {
    shortDay: dt.toFormat("ccc"),
    dayNum: dt.toFormat("d"),
    fullDate: dt.toFormat("cccc, LLL d"),
  };
}

// Convert "#6366f1" into an rgba tint for soft readable task block backgrounds
export function hexToRgba(hex, alpha = 0.14) {
  if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex)) {
    return `rgba(99, 102, 241, ${alpha})`;
  }
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Computes side-by-side column positions for tasks on a single day.
 *
 * Algorithm:
 * 1. Sort tasks by startTime (then longer duration first so big blocks sit left).
 * 2. Group mutually overlapping tasks into "clusters": as long as a task starts
 *    before the current cluster's latest endTime, it belongs to the same cluster.
 *    (SKIPPED tasks are still laid out so they stay visible, while conflict flags
 *    only count non-SKIPPED overlaps.)
 * 3. Inside each cluster, greedily assign each task to the first free sub-column
 *    (whose last task ended at or before this task's startTime).
 * 4. Every task in the cluster gets equal width = 100 / totalColumns, and
 *    left = (colIndex / totalColumns) * 100.
 *
 * Returns an array of { task, colIndex, totalColumns, hasConflict, topPx, heightPx, clampedStart, clampedEnd }.
 */
export function layoutDayTasks(tasks) {
  if (!tasks || tasks.length === 0) return [];

  const sorted = [...tasks].sort((a, b) => {
    const startDiff = timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
    if (startDiff !== 0) return startDiff;
    return timeToMinutes(b.endTime) - timeToMinutes(a.endTime);
  });

  // Step 1: Partition into overlapping clusters
  const clusters = [];
  let currentCluster = [];
  let clusterEnd = -1;

  for (const task of sorted) {
    const startMin = timeToMinutes(task.startTime);
    const endMin = timeToMinutes(task.endTime);

    if (currentCluster.length === 0 || startMin < clusterEnd) {
      currentCluster.push(task);
      clusterEnd = Math.max(clusterEnd, endMin);
    } else {
      clusters.push(currentCluster);
      currentCluster = [task];
      clusterEnd = endMin;
    }
  }
  if (currentCluster.length > 0) {
    clusters.push(currentCluster);
  }

  // Step 2: Detect real (non-SKIPPED) conflicts for the red warning badge
  const conflictIds = new Set();
  for (let i = 0; i < sorted.length; i += 1) {
    const a = sorted[i];
    if (a.status === "SKIPPED") continue;
    const aStart = timeToMinutes(a.startTime);
    const aEnd = timeToMinutes(a.endTime);

    for (let j = i + 1; j < sorted.length; j += 1) {
      const b = sorted[j];
      if (b.status === "SKIPPED") continue;
      const bStart = timeToMinutes(b.startTime);
      const bEnd = timeToMinutes(b.endTime);

      if (bStart >= aEnd) break; // sorted by startTime, no more overlaps
      if (aStart < bEnd && bStart < aEnd) {
        conflictIds.add(a.id);
        conflictIds.add(b.id);
      }
    }
  }

  // Step 3: Greedy sub-column packing inside each cluster
  const laidOut = [];
  for (const cluster of clusters) {
    const colEndTimes = [];
    const assigned = [];

    for (const task of cluster) {
      const startMin = timeToMinutes(task.startTime);
      const endMin = timeToMinutes(task.endTime);

      let colIndex = colEndTimes.findIndex((endTime) => endTime <= startMin);
      if (colIndex === -1) {
        colIndex = colEndTimes.length;
        colEndTimes.push(endMin);
      } else {
        colEndTimes[colIndex] = endMin;
      }

      assigned.push({ task, colIndex });
    }

    const totalColumns = colEndTimes.length;
    for (const item of assigned) {
      const rawStart = timeToMinutes(item.task.startTime);
      const rawEnd = timeToMinutes(item.task.endTime);

      // Clamp to the visible 06:00–24:00 grid so early/late tasks stay visible
      const visibleStart = Math.max(rawStart, GRID_START_MIN);
      const visibleEnd = Math.min(rawEnd, GRID_END_MIN);
      const clampedStart = rawStart < GRID_START_MIN;
      const clampedEnd = rawEnd > GRID_END_MIN;

      let topPx = ((visibleStart - GRID_START_MIN) / 60) * HOUR_HEIGHT_PX;
      let heightPx = ((visibleEnd - visibleStart) / 60) * HOUR_HEIGHT_PX;

      // Guarantee a clickable minimum height even for tasks completely outside 06:00–24:00
      if (rawEnd <= GRID_START_MIN) {
        topPx = 0;
        heightPx = 28;
      } else if (rawStart >= GRID_END_MIN) {
        topPx = TOTAL_GRID_HEIGHT_PX - 28;
        heightPx = 28;
      } else {
        heightPx = Math.max(heightPx, 28);
      }

      laidOut.push({
        task: item.task,
        colIndex: item.colIndex,
        totalColumns,
        hasConflict: conflictIds.has(item.task.id),
        topPx,
        heightPx,
        clampedStart,
        clampedEnd,
      });
    }
  }

  return laidOut;
}

// Snap a clicked Y pixel offset inside a day column to the nearest 30-min slot
export function yOffsetToSnappedTime(yPx) {
  const clampedY = Math.max(0, Math.min(yPx, TOTAL_GRID_HEIGHT_PX - 1));
  const minutesFromStart = (clampedY / HOUR_HEIGHT_PX) * 60;
  const snapped = Math.floor(minutesFromStart / 30) * 30;
  const startMin = Math.min(GRID_START_MIN + snapped, 23 * 60);
  const endMin = Math.min(startMin + 60, 23 * 60 + 59);
  return {
    startTime: minutesToTime(startMin),
    endTime: minutesToTime(endMin),
  };
}
