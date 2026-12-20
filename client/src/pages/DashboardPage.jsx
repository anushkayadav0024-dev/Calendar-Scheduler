import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { DateTime } from "luxon";
import { listEventTypesApi } from "../api/eventTypes";
import { useAuth } from "../hooks/useAuth";
import { parseApiError } from "../utils/errors";

export default function DashboardPage() {
  const { user } = useAuth();
  const [eventTypes, setEventTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadSummary() {
      try {
        const items = await listEventTypesApi();
        if (isMounted) setEventTypes(items);
      } catch (err) {
        if (isMounted) {
          setError(parseApiError(err, "Could not load summary.").message);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadSummary();
    return () => {
      isMounted = false;
    };
  }, []);

  const activeCount = eventTypes.filter((et) => et.isActive).length;
  const hostNow = DateTime.now()
    .setZone(user?.timezone || "UTC")
    .toFormat("ccc, LLL d · h:mm a");

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-semibold text-slate-900">
          Welcome, {user?.name}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Your timezone: <span className="font-medium">{user?.timezone}</span> ·{" "}
          {hostNow}
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-6 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Total Event Types</p>
          <p className="mt-2 text-3xl font-semibold text-slate-900">
            {loading ? "—" : eventTypes.length}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-medium text-slate-500">
            Active Event Types
          </p>
          <p className="mt-2 text-3xl font-semibold text-indigo-600">
            {loading ? "—" : activeCount}
          </p>
        </div>
      </div>

      <div className="mt-6">
        <Link
          to="/event-types"
          className="inline-flex items-center rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700"
        >
          Manage Event Types
        </Link>
      </div>
    </main>
  );
}
