import { useEffect, useState } from "react";
import { DateTime } from "luxon";
import { updateMeApi } from "../api/auth";
import { sendTestEmailApi } from "../api/reminders";
import TimezoneSelect from "../components/TimezoneSelect";
import { useAuth } from "../hooks/useAuth";
import { parseApiError } from "../utils/errors";

function getNotificationPermission() {
  try {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return "unsupported";
    }
    return Notification.permission; // "granted" | "denied" | "default"
  } catch {
    return "unsupported";
  }
}

export default function SettingsPage() {
  const { user, updateUser } = useAuth();

  const [timezone, setTimezone] = useState(user?.timezone || "UTC");
  const [tzSaving, setTzSaving] = useState(false);
  const [tzSaved, setTzSaved] = useState(false);
  const [tzError, setTzError] = useState("");

  const [defaultRemind, setDefaultRemind] = useState(
    user?.defaultRemindBeforeMin ?? 10
  );
  const [emailReminders, setEmailReminders] = useState(
    Boolean(user?.emailReminders)
  );
  const [remSaving, setRemSaving] = useState(false);
  const [remSaved, setRemSaved] = useState(false);
  const [remError, setRemError] = useState("");

  const [notifStatus, setNotifStatus] = useState(getNotificationPermission);
  const [testMessage, setTestMessage] = useState(null);
  const [sendingTestEmail, setSendingTestEmail] = useState(false);

  const [nowPreview, setNowPreview] = useState(() =>
    DateTime.now().setZone(user?.timezone || "UTC")
  );

  useEffect(() => {
    if (user?.timezone) setTimezone(user.timezone);
    if (user?.defaultRemindBeforeMin !== undefined) {
      setDefaultRemind(user.defaultRemindBeforeMin);
    }
    if (user?.emailReminders !== undefined) {
      setEmailReminders(Boolean(user.emailReminders));
    }
  }, [user?.timezone, user?.defaultRemindBeforeMin, user?.emailReminders]);

  useEffect(() => {
    const update = () => setNowPreview(DateTime.now().setZone(timezone || "UTC"));
    update();
    const id = setInterval(update, 30 * 1000);
    return () => clearInterval(id);
  }, [timezone]);

  async function handleSaveTimezone(e) {
    e.preventDefault();
    setTzSaving(true);
    setTzSaved(false);
    setTzError("");
    try {
      const data = await updateMeApi({ timezone });
      updateUser(data.user);
      setTzSaved(true);
    } catch (err) {
      setTzError(parseApiError(err, "Failed to update timezone.").message);
    } finally {
      setTzSaving(false);
    }
  }

  async function handleSaveReminders(e) {
    e.preventDefault();
    setRemSaving(true);
    setRemSaved(false);
    setRemError("");
    try {
      const data = await updateMeApi({
        defaultRemindBeforeMin: Number(defaultRemind),
        emailReminders,
      });
      updateUser(data.user);
      setRemSaved(true);
    } catch (err) {
      setRemError(parseApiError(err, "Failed to save reminder settings.").message);
    } finally {
      setRemSaving(false);
    }
  }

  async function handleEnableNotifications() {
    setTestMessage(null);
    try {
      if (typeof window === "undefined" || !("Notification" in window)) {
        setNotifStatus("unsupported");
        return;
      }
      const result = await Notification.requestPermission();
      setNotifStatus(result);
    } catch {
      setNotifStatus("unsupported");
    }
  }

  function handleTestNotification() {
    setTestMessage(null);
    // Always trigger an in-app alert via custom event handled by ReminderProvider
    window.dispatchEvent(
      new CustomEvent("planner:test-reminder", {
        detail: {
          taskId: `test-${Date.now()}`,
          title: "Test reminder",
          date: DateTime.now().setZone(timezone || "UTC").toISODate(),
          startTime: DateTime.now().setZone(timezone || "UTC").toFormat("HH:mm"),
          endTime: DateTime.now()
            .setZone(timezone || "UTC")
            .plus({ minutes: 30 })
            .toFormat("HH:mm"),
          categoryName: "Settings",
          color: "#6366f1",
          minutesUntilStart: 0,
          isTest: true,
        },
      })
    );

    try {
      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
        new Notification("Time to start: Test reminder", {
          body: "Browser notifications are working!",
        });
        setTestMessage({
          tone: "success",
          text: "Sent a browser notification and an in-app alert.",
        });
        return;
      }
    } catch {
      // Degrade gracefully to in-app alert
    }

    setTestMessage({
      tone: "info",
      text: "Showed an in-app alert (enable browser notifications for desktop popups).",
    });
  }

  async function handleTestEmail() {
    setSendingTestEmail(true);
    setTestMessage(null);
    try {
      const res = await sendTestEmailApi();
      setTestMessage({
        tone: res.dryRun ? "info" : "success",
        text: res.message,
      });
    } catch (err) {
      setTestMessage({
        tone: "error",
        text: parseApiError(err, "Could not send test email.").message,
      });
    } finally {
      setSendingTestEmail(false);
    }
  }

  const notifLabel =
    notifStatus === "granted"
      ? "Granted"
      : notifStatus === "denied"
        ? "Blocked"
        : notifStatus === "unsupported"
          ? "Unsupported"
          : "Not enabled";

  const notifBadgeClass =
    notifStatus === "granted"
      ? "bg-emerald-50 text-emerald-700"
      : notifStatus === "denied"
        ? "bg-red-50 text-red-700"
        : "bg-slate-100 text-slate-600";

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Settings</h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage your local timezone and reminder preferences.
        </p>
      </div>

      {/* Timezone */}
      <form
        onSubmit={handleSaveTimezone}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <h2 className="text-lg font-semibold text-slate-900">Timezone</h2>
        <p className="mt-0.5 text-sm text-slate-600">
          All task dates, "today" checks, and reminders use this timezone.
        </p>

        {tzError && (
          <div
            role="alert"
            className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {tzError}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <TimezoneSelect
            value={timezone}
            onChange={(next) => {
              setTimezone(next);
              setTzSaved(false);
              setTzError("");
            }}
          />
          <button
            type="submit"
            disabled={tzSaving}
            className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {tzSaving ? "Saving..." : "Save"}
          </button>
          {tzSaved && (
            <span className="text-sm font-medium text-emerald-600">Saved</span>
          )}
        </div>

        <p className="mt-3 text-xs text-slate-500">
          Current time in <span className="font-medium">{timezone}</span>:{" "}
          <span className="font-semibold text-slate-800">
            {nowPreview.isValid
              ? nowPreview.toFormat("ccc, LLL d, yyyy · HH:mm")
              : "—"}
          </span>
        </p>
      </form>

      {/* Reminders */}
      <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Reminders</h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Choose default timing and how you want to be notified before a task starts.
          </p>
        </div>

        {remError && (
          <div
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {remError}
          </div>
        )}

        <form onSubmit={handleSaveReminders} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <label
                htmlFor="default-remind"
                className="block text-sm font-medium text-slate-800"
              >
                Default reminder time
              </label>
              <p className="text-xs text-slate-500">
                Remind me X minutes before new tasks (0 = no reminder).
              </p>
            </div>
            <input
              id="default-remind"
              type="number"
              min={0}
              max={120}
              value={defaultRemind}
              onChange={(e) => {
                setDefaultRemind(e.target.value);
                setRemSaved(false);
              }}
              className="w-24 rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          <label className="flex items-center justify-between gap-4 border-t border-slate-100 pt-4">
            <div>
              <span className="block text-sm font-medium text-slate-800">
                Email me reminders
              </span>
              <span className="text-xs text-slate-500">
                Sends one email per due task (prints DRY RUN to server console if SMTP is unset).
              </span>
            </div>
            <input
              type="checkbox"
              checked={emailReminders}
              onChange={(e) => {
                setEmailReminders(e.target.checked);
                setRemSaved(false);
              }}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
          </label>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={remSaving}
              className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {remSaving ? "Saving..." : "Save reminder settings"}
            </button>
            {remSaved && (
              <span className="text-sm font-medium text-emerald-600">Saved</span>
            )}
          </div>
        </form>

        {/* Browser notification permission */}
        <div className="border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate-800">
                Browser notifications{" "}
                <span
                  className={`ml-2 rounded-full px-2 py-0.5 text-xs font-medium ${notifBadgeClass}`}
                >
                  {notifLabel}
                </span>
              </p>
              {notifStatus === "denied" && (
                <p className="mt-1 text-xs text-red-600">
                  Blocked — allow notifications for localhost in your browser&apos;s site settings.
                </p>
              )}
              {notifStatus === "unsupported" && (
                <p className="mt-1 text-xs text-slate-500">
                  Your browser does not support desktop notifications; in-app alerts still work.
                </p>
              )}
            </div>

            {notifStatus === "default" && (
              <button
                type="button"
                onClick={handleEnableNotifications}
                className="rounded-md border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-sm font-medium text-indigo-700 hover:bg-indigo-100"
              >
                Enable notifications
              </button>
            )}
          </div>
        </div>

        {/* Test buttons */}
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={handleTestNotification}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Send test notification
          </button>
          <button
            type="button"
            onClick={handleTestEmail}
            disabled={sendingTestEmail}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {sendingTestEmail ? "Sending..." : "Send test email"}
          </button>
        </div>

        {testMessage && (
          <div
            role="status"
            className={`rounded-md border px-3 py-2 text-xs font-medium ${
              testMessage.tone === "error"
                ? "border-red-200 bg-red-50 text-red-700"
                : testMessage.tone === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-indigo-200 bg-indigo-50 text-indigo-800"
            }`}
          >
            {testMessage.text}
          </div>
        )}
      </section>
    </main>
  );
}
