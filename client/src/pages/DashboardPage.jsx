import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { DateTime } from "luxon";
import { listCategoriesApi } from "../api/categories";
import { useAuth } from "../hooks/useAuth";
import { parseApiError } from "../utils/errors";

export default function DashboardPage() {
  const { user } = useAuth();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadSummary() {
      try {
        const items = await listCategoriesApi();
        if (isMounted) setCategories(items);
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
          <p className="text-sm font-medium text-slate-500">Study Categories</p>
          <p className="mt-2 text-3xl font-semibold text-slate-900">
            {loading ? "—" : categories.length}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Quick Access</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link
              to="/categories"
              className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-indigo-700"
            >
              Manage Categories
            </Link>
            <Link
              to="/availability"
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Availability
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
