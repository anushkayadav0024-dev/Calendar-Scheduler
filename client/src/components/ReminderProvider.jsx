import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getDueRemindersApi } from "../api/reminders";
import { updateTaskApi } from "../api/tasks";
import { useAuth } from "../hooks/useAuth";
import { useNowClock } from "../hooks/useNowClock";
import { parseApiError } from "../utils/errors";
import { checkCanMarkDone } from "../utils/time";
import { Button, Toast } from "./ui";
import { BellIcon, BellOffIcon } from "./ui/Icons";

const SHOWN_KEY = "planner_reminders_shown_v1";
const SNOOZE_KEY = "planner_reminders_snooze_v1";
const MUTE_KEY = "planner_reminders_muted_v1";
const POLL_INTERVAL_MS = 30 * 1000;
const SNOOZE_MS = 5 * 60 * 1000;
const MAX_AGE_MS = 48 * 60 * 60 * 1000;

function reminderKey(r) {
  return `${r.taskId}|${r.date}|${r.startTime}`;
}

function readJsonMap(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeJsonMap(storageKey, map) {
  try {
    const now = Date.now();
    const cleaned = {};
    for (const [key, ts] of Object.entries(map)) {
      if (typeof ts === "number" && now - ts < MAX_AGE_MS) {
        cleaned[key] = ts;
      }
    }
    localStorage.setItem(storageKey, JSON.stringify(cleaned));
  } catch {
    // Ignore storage quota or privacy-mode failures
  }
}

function readMuted() {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

function playBeep() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.26);
    setTimeout(() => ctx.close().catch(() => {}), 400);
  } catch {
    // Audio playback may be blocked before user gesture
  }
}

function showBrowserNotification(reminder) {
  try {
    if (
      typeof window === "undefined" ||
      !("Notification" in window) ||
      Notification.permission !== "granted"
    ) {
      return;
    }
    new Notification(`Time to start: ${reminder.title}`, {
      body: `${reminder.date} · ${reminder.startTime}–${reminder.endTime}`,
    });
  } catch {
    // Degrade gracefully to in-app alert
  }
}

export default function ReminderProvider({ children }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const timezone = user?.timezone;
  const now = useNowClock(timezone);

  const [alerts, setAlerts] = useState([]);
  const [muted, setMuted] = useState(readMuted);
  const [busyId, setBusyId] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const showToast = useCallback((message, tone = "error") => {
    setToast({ message, tone });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 4000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(MUTE_KEY, next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const checkReminders = useCallback(async () => {
    if (!user) return;
    try {
      const due = await getDueRemindersApi();
      const now = Date.now();
      const shown = readJsonMap(SHOWN_KEY);
      const snoozed = readJsonMap(SNOOZE_KEY);
      const newlyTriggered = [];

      for (const r of due) {
        const key = reminderKey(r);
        if (shown[key]) continue;
        if (snoozed[key] && snoozed[key] > now) continue;

        shown[key] = now;
        delete snoozed[key];
        newlyTriggered.push(r);
        showBrowserNotification(r);
      }

      if (newlyTriggered.length > 0) {
        writeJsonMap(SHOWN_KEY, shown);
        writeJsonMap(SNOOZE_KEY, snoozed);
        if (!mutedRef.current) playBeep();
        setAlerts((prev) => {
          const existingKeys = new Set(prev.map(reminderKey));
          const toAdd = newlyTriggered.filter(
            (r) => !existingKeys.has(reminderKey(r))
          );
          return [...prev, ...toAdd];
        });
      }
    } catch {
      // Silently retry on next poll so transient network glitches don't spam errors
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setAlerts([]);
      return undefined;
    }

    checkReminders();
    const interval = setInterval(checkReminders, POLL_INTERVAL_MS);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        checkReminders();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [user, checkReminders]);

  // Listen for "Send test notification" button on Settings page
  useEffect(() => {
    function handleTestReminder(e) {
      const reminder = e.detail;
      if (!reminder) return;
      if (!mutedRef.current) playBeep();
      setAlerts((prev) => [...prev, reminder]);
    }
    window.addEventListener("planner:test-reminder", handleTestReminder);
    return () =>
      window.removeEventListener("planner:test-reminder", handleTestReminder);
  }, []);

  function dismissAlert(reminder) {
    const key = reminderKey(reminder);
    setAlerts((prev) => prev.filter((a) => reminderKey(a) !== key));
  }

  function snoozeAlert(reminder) {
    const key = reminderKey(reminder);
    if (!reminder.isTest) {
      const shown = readJsonMap(SHOWN_KEY);
      const snoozed = readJsonMap(SNOOZE_KEY);
      delete shown[key];
      snoozed[key] = Date.now() + SNOOZE_MS;
      writeJsonMap(SHOWN_KEY, shown);
      writeJsonMap(SNOOZE_KEY, snoozed);
    }
    setAlerts((prev) => prev.filter((a) => reminderKey(a) !== key));
  }

  async function markDone(reminder) {
    if (reminder.isTest) {
      dismissAlert(reminder);
      return;
    }
    const doneCheck = checkCanMarkDone(reminder, now, timezone);
    if (!doneCheck.allowed) {
      showToast(doneCheck.reason, "warning");
      return;
    }
    setBusyId(reminder.taskId);
    try {
      await updateTaskApi(reminder.taskId, { status: "DONE" });
      dismissAlert(reminder);
    } catch (err) {
      showToast(
        parseApiError(err, "Could not mark task done.").message,
        "error"
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      {children}
      {user && alerts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2.5"
        >
          {alerts.map((reminder) => {
            const key = reminderKey(reminder);
            const doneCheck = reminder.isTest
              ? { allowed: false, reason: "Test notification" }
              : checkCanMarkDone(reminder, now, timezone);
            const showMarkDone = !reminder.isTest;

            return (
              <div
                key={key}
                className="toast-in rounded-2xl border border-sky-200 bg-white/95 p-4 shadow-(--shadow-lift) backdrop-blur-md dark:border-[#30525C] dark:bg-[#224550] dark:shadow-none"
                style={{
                  borderLeftWidth: "4px",
                  borderLeftColor: reminder.color || "#09A1A1",
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-700 dark:text-[#8FE3E3]">
                      Reminder
                    </p>
                    <p className="mt-0.5 truncate font-display text-sm font-semibold text-ink-strong dark:text-[#F4F1EA]">
                      Time to start: {reminder.title}
                    </p>
                    <p className="text-xs tabular-nums text-muted dark:text-[#ACC0D3]">
                      {reminder.startTime}–{reminder.endTime}
                      {reminder.categoryName ? ` · ${reminder.categoryName}` : ""}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={toggleMute}
                    aria-label={muted ? "Unmute reminder beep" : "Mute reminder beep"}
                    title={muted ? "Unmute reminder beep" : "Mute reminder beep"}
                    className="cursor-pointer rounded-lg p-1.5 text-muted hover:bg-sky-100 hover:text-ink-strong dark:text-[#ACC0D3] dark:hover:bg-[#30525C] dark:hover:text-[#F4F1EA]"
                  >
                    {muted ? (
                      <BellOffIcon className="h-4 w-4" />
                    ) : (
                      <BellIcon className="h-4 w-4" />
                    )}
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {showMarkDone && (
                    <Button
                      size="sm"
                      loading={busyId === reminder.taskId}
                      disabled={!doneCheck.allowed}
                      title={!doneCheck.allowed ? doneCheck.reason : undefined}
                      aria-label={
                        !doneCheck.allowed ? doneCheck.reason : "Mark done"
                      }
                      onClick={() => markDone(reminder)}
                    >
                      Mark done
                    </Button>
                  )}
                  <Button
                    variant="peach"
                    size="sm"
                    onClick={() => snoozeAlert(reminder)}
                  >
                    Snooze 5 min
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      dismissAlert(reminder);
                      navigate(`/planner?date=${reminder.date}&view=day`);
                    }}
                  >
                    Open planner
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => dismissAlert(reminder)}
                  >
                    Dismiss
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {toast && (
        <Toast
          message={toast.message}
          tone={toast.tone}
          onDismiss={() => setToast(null)}
        />
      )}
    </>
  );
}
