import { useEffect, useRef, useState } from "react";

export default function EventTypeCard({
  eventType,
  username,
  onEdit,
  onDelete,
  deleting,
}) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  async function handleCopyLink() {
    const publicUrl = `${window.location.origin}/${username}/${eventType.slug}`;
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be blocked in restricted contexts
      setCopied(false);
    }
  }

  return (
    <article className="flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div>
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900">
            {eventType.title}
          </h2>
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${
              eventType.isActive
                ? "bg-emerald-50 text-emerald-700"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {eventType.isActive ? "Active" : "Inactive"}
          </span>
        </div>

        <p className="mt-1 text-sm font-medium text-indigo-600">
          {eventType.durationMin} min
        </p>

        <p className="mt-1 truncate text-xs text-slate-500">
          /{username}/{eventType.slug}
        </p>

        {eventType.description && (
          <p className="mt-3 text-sm text-slate-600">{eventType.description}</p>
        )}

        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
          <span>
            Buffers: {eventType.bufferBeforeMin}m before /{" "}
            {eventType.bufferAfterMin}m after
          </span>
          <span>Notice: {eventType.minNoticeHours}h</span>
          <span>Window: {eventType.maxDaysAhead}d</span>
        </div>
      </div>

      <div className="mt-5 border-t border-slate-100 pt-4">
        {confirmingDelete ? (
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-red-700">
              Delete this event type?
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                disabled={deleting}
                className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onDelete(eventType.id);
                  setConfirmingDelete(false);
                }}
                disabled={deleting}
                className="rounded-md bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deleting ? "Deleting..." : "Confirm"}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="rounded-md border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-sm font-medium text-indigo-700 transition hover:bg-indigo-100"
            >
              {copied ? "Copied!" : "Copy link"}
            </button>
            <button
              type="button"
              onClick={() => onEdit(eventType)}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              className="rounded-md border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 transition hover:bg-red-50"
            >
              Delete
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
