import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getPublicProfileApi } from "../api/public";
import { parseApiError } from "../utils/errors";

export default function PublicProfilePage() {
  const { username } = useParams();
  const [host, setHost] = useState(null);
  const [eventTypes, setEventTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadProfile() {
      setLoading(true);
      setNotFound(false);
      setError("");

      try {
        const data = await getPublicProfileApi(username);
        if (isMounted) {
          setHost(data.host);
          setEventTypes(data.eventTypes);
        }
      } catch (err) {
        if (!isMounted) return;
        if (err.response?.status === 404) {
          setNotFound(true);
        } else {
          setError(parseApiError(err, "Could not load this profile.").message);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadProfile();
    return () => {
      isMounted = false;
    };
  }, [username]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <p className="text-sm text-slate-600">Loading profile...</p>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p className="text-sm font-semibold text-indigo-600">404</p>
          <h1 className="mt-1 text-2xl font-semibold text-slate-900">
            User not found
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            We couldn&apos;t find a scheduling page for{" "}
            <span className="font-medium">@{username}</span>.
          </p>
          <Link
            to="/login"
            className="mt-6 inline-block rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Go to sign in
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
    <main className="mx-auto min-h-screen max-w-4xl px-4 py-12 sm:px-6">
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-indigo-100 text-xl font-semibold text-indigo-700">
          {host.name.charAt(0).toUpperCase()}
        </div>
        <h1 className="mt-4 text-2xl font-semibold text-slate-900">
          {host.name}
        </h1>
        <p className="mt-1 text-sm text-slate-500">@{host.username}</p>
        <p className="mt-1 text-xs text-slate-400">Timezone: {host.timezone}</p>
      </div>

      {eventTypes.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          This host has no active event types right now.
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {eventTypes.map((eventType) => (
            <Link
              key={eventType.id}
              to={`/${host.username}/${eventType.slug}`}
              className="group rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-indigo-300 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-lg font-semibold text-slate-900 group-hover:text-indigo-600">
                  {eventType.title}
                </h2>
                <span className="shrink-0 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                  {eventType.durationMin} min
                </span>
              </div>

              {eventType.description && (
                <p className="mt-2 text-sm text-slate-600">
                  {eventType.description}
                </p>
              )}

              <p className="mt-4 text-xs font-medium text-indigo-600">
                View details →
              </p>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
