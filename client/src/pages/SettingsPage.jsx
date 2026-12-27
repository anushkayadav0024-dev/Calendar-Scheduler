import { useEffect, useState } from "react";
import { DateTime } from "luxon";
import { updateMeApi } from "../api/auth";
import { sendTestEmailApi } from "../api/reminders";
import TimezoneSelect from "../components/TimezoneSelect";
import { Badge, Button, Card, Input, PageHeader } from "../components/ui";
import {
  BellIcon,
  ClockIcon,
  MonitorIcon,
  MoonIcon,
  SunIcon,
} from "../components/ui/Icons";
import { useAuth } from "../hooks/useAuth";
import { useTheme } from "../hooks/useTheme";
import { parseApiError } from "../utils/errors";

function getNotificationPermission() {
  try {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return "unsupported";
    }
    return Notification.permission;
  } catch {
    return "unsupported";
  }
}

export default function SettingsPage() {
  const { user, updateUser } = useAuth();
  const { mode: themeMode, setMode: setThemeMode } = useTheme();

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
          color: "#09A1A1",
          minutesUntilStart: 0,
          isTest: true,
        },
      })
    );

    try {
      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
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
      // Degrade gracefully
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

  const notifTone =
    notifStatus === "granted"
      ? "brand"
      : notifStatus === "denied"
        ? "coral"
        : "sky";

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <PageHeader
        title="Settings"
        subtitle="Manage your appearance, local timezone, and reminder preferences."
      />

      {/* Appearance card */}
      <Card solid className="p-6">
        <div className="flex items-start gap-3">
          <span className="rounded-xl bg-rose-50 p-2 text-rose-600 dark:bg-[#462530] dark:text-[#DDAEAD]">
            <MoonIcon className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-lg font-semibold text-ink-strong dark:text-[#F7EEE5]">
              Appearance
            </h2>
            <p className="text-sm text-muted dark:text-[#C9A8AA]">
              Choose Light, Dark (Rosewood), or follow your system setting.
            </p>
          </div>
        </div>

        <div
          className="mt-4 grid grid-cols-3 gap-2.5 sm:max-w-md"
          role="group"
          aria-label="Theme preference"
        >
          {[
            { key: "light", label: "Light", Icon: SunIcon },
            { key: "dark", label: "Dark", Icon: MoonIcon },
            { key: "system", label: "System", Icon: MonitorIcon },
          ].map(({ key, label, Icon }) => {
            const active = themeMode === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setThemeMode(key)}
                className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? "border-brand-600 bg-brand-50 text-brand-800 dark:border-[#DDAEAD] dark:bg-[#713B4B] dark:text-[#F7EEE5]"
                    : "border-sky-200 bg-white text-ink hover:bg-sky-50 dark:border-[#4A2E3A] dark:bg-[#33202A] dark:text-[#C9A8AA] dark:hover:border-[#916878] dark:hover:text-[#F7EEE5]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Timezone card */}
      <Card solid className="p-6">
        <form onSubmit={handleSaveTimezone} className="space-y-4">
          <div className="flex items-start gap-3">
            <span className="rounded-xl bg-sky-100 p-2 text-steel-700 dark:bg-[#1F2A3A] dark:text-[#8DB5E0]">
              <ClockIcon className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-lg font-semibold text-ink-strong dark:text-[#F7EEE5]">
                Timezone
              </h2>
              <p className="text-sm text-muted dark:text-[#C9A8AA]">
                All task dates, &ldquo;today&rdquo; checks, and reminders use
                this timezone.
              </p>
            </div>
          </div>

          {tzError && (
            <div
              role="alert"
              className="rounded-xl border border-coral-300 bg-coral-50 px-3.5 py-2 text-sm text-coral-900 dark:border-[#7D3A46] dark:bg-[#3A1C23] dark:text-[#FF9E9E]"
            >
              {tzError}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <TimezoneSelect
              value={timezone}
              onChange={(next) => {
                setTimezone(next);
                setTzSaved(false);
                setTzError("");
              }}
            />
            <Button type="submit" loading={tzSaving}>
              Save
            </Button>
            {tzSaved && <Badge tone="sage">Saved</Badge>}
          </div>

          <p className="text-xs text-muted dark:text-[#C9A8AA]">
            Current time in{" "}
            <span className="font-medium text-ink dark:text-[#F7EEE5]">
              {timezone}
            </span>
            :{" "}
            <span className="font-semibold tabular-nums text-ink-strong dark:text-[#F7EEE5]">
              {nowPreview.isValid
                ? nowPreview.toFormat("ccc, LLL d, yyyy · HH:mm")
                : "—"}
            </span>
          </p>
        </form>
      </Card>

      {/* Reminders card */}
      <Card solid className="space-y-5 p-6">
        <div className="flex items-start gap-3">
          <span className="rounded-xl bg-peach-100 p-2 text-ink-strong dark:bg-[#3B281B] dark:text-[#F2B66D]">
            <BellIcon className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-lg font-semibold text-ink-strong dark:text-[#F7EEE5]">
              Reminders
            </h2>
            <p className="text-sm text-muted dark:text-[#C9A8AA]">
              Choose default timing and how you want to be notified before a
              task starts.
            </p>
          </div>
        </div>

        {remError && (
          <div
            role="alert"
            className="rounded-xl border border-coral-300 bg-coral-50 px-3.5 py-2 text-sm text-coral-900 dark:border-[#7D3A46] dark:bg-[#3A1C23] dark:text-[#FF9E9E]"
          >
            {remError}
          </div>
        )}

        <form onSubmit={handleSaveReminders} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-ink-strong dark:text-[#F7EEE5]">
                Default reminder time
              </p>
              <p className="text-xs text-muted dark:text-[#C9A8AA]">
                Remind me X minutes before new tasks (0 = no reminder).
              </p>
            </div>
            <Input
              id="default-remind"
              type="number"
              min={0}
              max={120}
              value={defaultRemind}
              onChange={(e) => {
                setDefaultRemind(e.target.value);
                setRemSaved(false);
              }}
              className="w-24"
            />
          </div>

          <label className="flex cursor-pointer items-center justify-between gap-4 border-t border-sky-100 pt-4 dark:border-[#4A2E3A]/65">
            <div>
              <span className="block text-sm font-medium text-ink-strong dark:text-[#F7EEE5]">
                Email me reminders
              </span>
              <span className="text-xs text-muted dark:text-[#C9A8AA]">
                Sends one email per due task (prints DRY RUN to server console
                if SMTP is unset).
              </span>
            </div>
            <input
              type="checkbox"
              checked={emailReminders}
              onChange={(e) => {
                setEmailReminders(e.target.checked);
                setRemSaved(false);
              }}
              className="h-4 w-4 rounded border-sky-300 text-brand-600 accent-[#09A1A1] dark:border-[#916878] dark:accent-[#A65F70]"
            />
          </label>

          <div className="flex items-center gap-3">
            <Button type="submit" loading={remSaving}>
              Save reminder settings
            </Button>
            {remSaved && <Badge tone="sage">Saved</Badge>}
          </div>
        </form>

        <div className="border-t border-sky-100 pt-4 dark:border-[#4A2E3A]/65">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink-strong dark:text-[#F7EEE5]">
                Browser notifications
                <Badge tone={notifTone === "brand" ? "sage" : notifTone}>
                  {notifLabel}
                </Badge>
              </p>
              {notifStatus === "denied" && (
                <p className="mt-1 text-xs text-coral-700 dark:text-[#FF7B7B]">
                  Blocked — allow notifications for localhost in your
                  browser&apos;s site settings.
                </p>
              )}
              {notifStatus === "unsupported" && (
                <p className="mt-1 text-xs text-muted dark:text-[#C9A8AA]">
                  Your browser does not support desktop notifications; in-app
                  alerts still work.
                </p>
              )}
            </div>

            {notifStatus === "default" && (
              <Button
                variant="secondary"
                size="sm"
                onClick={handleEnableNotifications}
              >
                Enable notifications
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-sky-100 pt-4 dark:border-[#4A2E3A]/65">
          <Button variant="secondary" size="sm" onClick={handleTestNotification}>
            Send test notification
          </Button>
          <Button
            variant="secondary"
            size="sm"
            loading={sendingTestEmail}
            onClick={handleTestEmail}
          >
            Send test email
          </Button>
        </div>

        {testMessage && (
          <div
            role="status"
            className={`rounded-xl border px-3.5 py-2 text-xs font-medium ${
              testMessage.tone === "error"
                ? "border-coral-300 bg-coral-50 text-coral-900 dark:border-[#7D3A46] dark:bg-[#3A1C23] dark:text-[#FF9E9E]"
                : testMessage.tone === "success"
                  ? "border-brand-200 bg-brand-50 text-brand-800 dark:border-[#35695F] dark:bg-[#1B3330] dark:text-[#B8EFE2]"
                  : "border-sky-300 bg-sky-50 text-ink dark:border-[#4A2E3A] dark:bg-[#33202A] dark:text-[#F7EEE5]"
            }`}
          >
            {testMessage.text}
          </div>
        )}
      </Card>
    </main>
  );
}
