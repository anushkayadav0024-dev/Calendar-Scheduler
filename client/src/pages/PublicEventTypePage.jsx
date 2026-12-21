import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getPublicEventTypeApi } from "../api/public";
import { parseApiError } from "../utils/errors";

export default function PublicEventTypePage() {
  const { username, slug } = useParams();
  const [host, setHost] = useState(null);
  const [eventType, setEventType] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadEventType() {
      setLoading(true);
      setNotFound(false);
      setError("");

      try {
        const data = await getPublicEventTypeApi(username, slug);
        if (isMounted) {
          setHost(data.host);
          setEventType(data.eventType);
        }
      } catch (err) {
        if (!isMounted) return;
        if (err.response?.status === 404) {
          setNotFound(true);
        } else {
          setError(
            parseApiError(err, "Could not load this event type.").message
          );
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadEventType();
    return () => {
      isMounted = false;
    };
  }, [username, slug]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <p className="text-sm text-slate-600">Loading event type...</p>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p className="text-sm font-semibold text-indigo-600">404</p>
          <h1 className="mt-1 text-2xl font-semibold text-slate-900">
            Event type not found
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            This booking link doesn&apos;t exist or is currently inactive.
          </p>
          <Link
            to={`/${username}`}
            className="mt-6 inline-block rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Back to @{username}
          </Link>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700">
          {error}
        </div>
      </div>
    );
  }

  return (
    <main className="mx-auto min-h-screen max-w-3xl px-4 py-12 sm:px-6">
      <Link
        to={`/${host.username}`}
        className="text-sm font-medium text-indigo-600 hover:text-indigo-500"
      >
        ← Back to {host.name}
      </Link>

      <div className="mt-4 rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-sm font-medium text-slate-500">
          {host.name} (@{host.username})
        </p>
        <h1 className="mt-1 text-2xl font-semibold text-slate-900">
          {eventType.title}
        </h1>
        <p className="mt-1 text-sm font-medium text-indigo-600">
          {eventType.durationMin} min
        </p>

        {eventType.description && (
          <p className="mt-4 text-sm text-slate-700">{eventType.description}</p>
        )}

        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
          <span>Host timezone: {host.timezone}</span>
          <span>Min notice: {eventType.minNoticeHours}h</span>
          <span>Booking window: {eventType.maxDaysAhead} days</span>
        </div>

        <div className="mt-8 rounded-lg border border-dashed border-indigo-200 bg-indigo-50/60 p-6 text-center">
          <p className="text-base font-semibold text-indigo-900">
            Booking coming soon
          </p>
          <p className="mt-1 text-sm text-indigo-700">
            Available time slots and booking will be added in the next phase.
          </p>
        </div>
      </div>
    </main>
  );
}
