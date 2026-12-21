import { useState } from "react";
import { parseApiError } from "../utils/errors";

function getTodayUtcDate() {
  return new Date().toISOString().slice(0, 10);
}

export default function DateOverridesSection({
  overrides,
  onCreate,
  onDelete,
}) {
  const [date, setDate] = useState("");
  const [isUnavailable, setIsUnavailable] = useState(true);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("13:00");

  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [saved, setSaved] = useState(false);

  async function handleAdd(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    setFieldErrors({});
    setSaved(false);

    const payload = isUnavailable
      ? { date, isUnavailable: true }
      : { date, isUnavailable: false, startTime, endTime };

    try {
      await onCreate(payload);
      setDate("");
      setIsUnavailable(true);
      setSaved(true);
    } catch (err) {
      const parsed = parseApiError(err, "Could not add override.");
      setError(parsed.message);
      setFieldErrors(parsed.fieldErrors);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRemove(id) {
    setError("");
    setSaved(false);
    setDeletingId(id);
    try {
      await onDelete(id);
    } catch (err) {
      setError(parseApiError(err, "Could not delete override.").message);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Date Overrides
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Block off specific dates or set custom hours that replace your
            weekly schedule.
          </p>
        </div>
        {saved && (
          <span className="text-sm font-medium text-emerald-600">Saved</span>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <form
        onSubmit={handleAdd}
        className="mt-5 rounded-lg border border-slate-100 bg-slate-50 p-4"
        noValidate
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="override-date"
              className="block text-sm font-medium text-slate-700"
            >
              Date
            </label>
            <input
              id="override-date"
              type="date"
              min={getTodayUtcDate()}
              required
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setSaved(false);
                setFieldErrors((prev) => ({ ...prev, date: undefined }));
              }}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
            />
            {fieldErrors.date && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.date}</p>
            )}
          </div>

          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={isUnavailable}
                onChange={(e) => {
                  setIsUnavailable(e.target.checked);
                  setFieldErrors({});
                }}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              Unavailable all day
            </label>
          </div>
        </div>

        {!isUnavailable && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="override-start"
                className="block text-sm font-medium text-slate-700"
              >
                Start time
              </label>
              <input
                id="override-start"
                type="time"
                value={startTime}
                onChange={(e) => {
                  setStartTime(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, startTime: undefined }));
                }}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
              />
              {fieldErrors.startTime && (
                <p className="mt-1 text-xs text-red-600">
                  {fieldErrors.startTime}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="override-end"
                className="block text-sm font-medium text-slate-700"
              >
                End time
              </label>
              <input
                id="override-end"
                type="time"
                value={endTime}
                onChange={(e) => {
                  setEndTime(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, endTime: undefined }));
                }}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
              />
              {fieldErrors.endTime && (
                <p className="mt-1 text-xs text-red-600">
                  {fieldErrors.endTime}
                </p>
              )}
            </div>
          </div>
        )}

        <div className="mt-4">
          <button
            type="submit"
            disabled={submitting}
            className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Adding..." : "Add override"}
          </button>
        </div>
      </form>

      <div className="mt-6">
        <h3 className="text-sm font-semibold text-slate-700">
          Upcoming Overrides
        </h3>

        {overrides.length === 0 ? (
          <p className="mt-3 rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
            No upcoming date overrides yet.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200">
            {overrides.map((override) => (
              <li
                key={override.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {override.date}
                  </p>
                  <p className="text-xs text-slate-500">
                    {override.isUnavailable
                      ? "Unavailable all day"
                      : `${override.startTime} – ${override.endTime}`}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleRemove(override.id)}
                  disabled={deletingId === override.id}
                  className="rounded-md border border-red-200 px-3 py-1 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-60"
                >
                  {deletingId === override.id ? "Deleting..." : "Delete"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
