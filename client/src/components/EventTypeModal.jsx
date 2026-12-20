import { useState } from "react";
import { parseApiError } from "../utils/errors";

const DEFAULT_FORM = {
  title: "",
  slug: "",
  description: "",
  durationMin: 30,
  bufferBeforeMin: 0,
  bufferAfterMin: 0,
  minNoticeHours: 4,
  maxDaysAhead: 60,
  isActive: true,
};

export default function EventTypeModal({ eventType, onClose, onSave }) {
  const isEditing = Boolean(eventType);

  const [form, setForm] = useState(
    eventType
      ? {
          title: eventType.title,
          slug: eventType.slug,
          description: eventType.description || "",
          durationMin: eventType.durationMin,
          bufferBeforeMin: eventType.bufferBeforeMin,
          bufferAfterMin: eventType.bufferAfterMin,
          minNoticeHours: eventType.minNoticeHours,
          maxDaysAhead: eventType.maxDaysAhead,
          isActive: eventType.isActive,
        }
      : DEFAULT_FORM
  );
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  function handleChange(e) {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setFieldErrors({});
    setSubmitting(true);

    const payload = {
      title: form.title,
      description: form.description.trim() ? form.description.trim() : null,
      durationMin: Number(form.durationMin),
      bufferBeforeMin: Number(form.bufferBeforeMin),
      bufferAfterMin: Number(form.bufferAfterMin),
      minNoticeHours: Number(form.minNoticeHours),
      maxDaysAhead: Number(form.maxDaysAhead),
      isActive: form.isActive,
    };

    // Omit blank slug so the backend auto-generates one on create
    if (form.slug.trim()) {
      payload.slug = form.slug.trim();
    }

    try {
      await onSave(payload);
      onClose();
    } catch (err) {
      const parsed = parseApiError(err, "Could not save event type.");
      setError(parsed.message);
      setFieldErrors(parsed.fieldErrors);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-type-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h2
            id="event-type-modal-title"
            className="text-lg font-semibold text-slate-900"
          >
            {isEditing ? "Edit Event Type" : "New Event Type"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-2 py-1 text-sm text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          >
            Close
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
          <div>
            <label
              htmlFor="et-title"
              className="block text-sm font-medium text-slate-700"
            >
              Title
            </label>
            <input
              id="et-title"
              name="title"
              type="text"
              required
              placeholder="e.g. 30 Min Intro Call"
              value={form.title}
              onChange={handleChange}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
            />
            {fieldErrors.title && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.title}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="et-slug"
              className="block text-sm font-medium text-slate-700"
            >
              Slug{" "}
              <span className="font-normal text-slate-400">
                (optional — auto-generated from title if empty)
              </span>
            </label>
            <input
              id="et-slug"
              name="slug"
              type="text"
              placeholder="e.g. 30-min-intro-call"
              value={form.slug}
              onChange={handleChange}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
            />
            {fieldErrors.slug && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.slug}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="et-description"
              className="block text-sm font-medium text-slate-700"
            >
              Description{" "}
              <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <textarea
              id="et-description"
              name="description"
              rows={2}
              value={form.description}
              onChange={handleChange}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
            />
            {fieldErrors.description && (
              <p className="mt-1 text-xs text-red-600">
                {fieldErrors.description}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="et-durationMin"
                className="block text-sm font-medium text-slate-700"
              >
                Duration (minutes)
              </label>
              <input
                id="et-durationMin"
                name="durationMin"
                type="number"
                min={5}
                max={480}
                value={form.durationMin}
                onChange={handleChange}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
              />
              {fieldErrors.durationMin && (
                <p className="mt-1 text-xs text-red-600">
                  {fieldErrors.durationMin}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="et-minNoticeHours"
                className="block text-sm font-medium text-slate-700"
              >
                Min notice (hours)
              </label>
              <input
                id="et-minNoticeHours"
                name="minNoticeHours"
                type="number"
                min={0}
                max={720}
                value={form.minNoticeHours}
                onChange={handleChange}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
              />
              {fieldErrors.minNoticeHours && (
                <p className="mt-1 text-xs text-red-600">
                  {fieldErrors.minNoticeHours}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="et-bufferBeforeMin"
                className="block text-sm font-medium text-slate-700"
              >
                Buffer before (min)
              </label>
              <input
                id="et-bufferBeforeMin"
                name="bufferBeforeMin"
                type="number"
                min={0}
                max={120}
                value={form.bufferBeforeMin}
                onChange={handleChange}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
              />
              {fieldErrors.bufferBeforeMin && (
                <p className="mt-1 text-xs text-red-600">
                  {fieldErrors.bufferBeforeMin}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="et-bufferAfterMin"
                className="block text-sm font-medium text-slate-700"
              >
                Buffer after (min)
              </label>
              <input
                id="et-bufferAfterMin"
                name="bufferAfterMin"
                type="number"
                min={0}
                max={120}
                value={form.bufferAfterMin}
                onChange={handleChange}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
              />
              {fieldErrors.bufferAfterMin && (
                <p className="mt-1 text-xs text-red-600">
                  {fieldErrors.bufferAfterMin}
                </p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="et-maxDaysAhead"
                className="block text-sm font-medium text-slate-700"
              >
                Max days ahead
              </label>
              <input
                id="et-maxDaysAhead"
                name="maxDaysAhead"
                type="number"
                min={1}
                max={365}
                value={form.maxDaysAhead}
                onChange={handleChange}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
              />
              {fieldErrors.maxDaysAhead && (
                <p className="mt-1 text-xs text-red-600">
                  {fieldErrors.maxDaysAhead}
                </p>
              )}
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              name="isActive"
              checked={form.isActive}
              onChange={handleChange}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Active (available for scheduling)
          </label>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting
                ? "Saving..."
                : isEditing
                  ? "Save changes"
                  : "Create event type"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
