import { useEffect, useState } from "react";
import { updateMeApi } from "../api/auth";
import {
  createOverrideApi,
  deleteOverrideApi,
  getAvailabilityApi,
  listOverridesApi,
  saveAvailabilityApi,
} from "../api/availability";
import DateOverridesSection from "../components/DateOverridesSection";
import TimezoneSelect from "../components/TimezoneSelect";
import WeeklyHoursEditor from "../components/WeeklyHoursEditor";
import { useAuth } from "../hooks/useAuth";
import { parseApiError } from "../utils/errors";

export default function AvailabilityPage() {
  const { user, updateUser } = useAuth();

  const [timezone, setTimezone] = useState(user?.timezone || "UTC");
  const [tzSaving, setTzSaving] = useState(false);
  const [tzSaved, setTzSaved] = useState(false);
  const [tzError, setTzError] = useState("");

  const [rules, setRules] = useState([]);
  const [overrides, setOverrides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    if (user?.timezone) {
      setTimezone(user.timezone);
    }
  }, [user?.timezone]);

  async function loadData() {
    setLoading(true);
    setLoadError("");
    try {
      const [fetchedRules, fetchedOverrides] = await Promise.all([
        getAvailabilityApi(),
        listOverridesApi(),
      ]);
      setRules(fetchedRules);
      setOverrides(fetchedOverrides);
    } catch (err) {
      setLoadError(
        parseApiError(err, "Failed to load availability settings.").message
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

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

  async function handleSaveRules(nextRules) {
    const savedRules = await saveAvailabilityApi(nextRules);
    setRules(savedRules);
  }

  async function handleCreateOverride(payload) {
    const created = await createOverrideApi(payload);
    setOverrides((prev) =>
      [...prev, created].sort((a, b) => a.date.localeCompare(b.date))
    );
  }

  async function handleDeleteOverride(id) {
    await deleteOverrideApi(id);
    setOverrides((prev) => prev.filter((item) => item.id !== id));
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Availability</h1>
        <p className="mt-1 text-sm text-slate-600">
          Choose your timezone, set recurring weekly hours, and add date
          overrides.
        </p>
      </div>

      <form
        onSubmit={handleSaveTimezone}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <h2 className="text-lg font-semibold text-slate-900">Timezone</h2>
        <p className="mt-0.5 text-sm text-slate-600">
          Weekly hours and overrides are interpreted in this local timezone.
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
            className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {tzSaving ? "Saving..." : "Save"}
          </button>
          {tzSaved && (
            <span className="text-sm font-medium text-emerald-600">Saved</span>
          )}
        </div>
      </form>

      {loadError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <span>{loadError}</span>
          <button
            type="button"
            onClick={loadData}
            className="shrink-0 font-medium underline"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading availability...
        </div>
      ) : (
        <>
          <WeeklyHoursEditor initialRules={rules} onSave={handleSaveRules} />
          <DateOverridesSection
            overrides={overrides}
            onCreate={handleCreateOverride}
            onDelete={handleDeleteOverride}
          />
        </>
      )}
    </main>
  );
}
