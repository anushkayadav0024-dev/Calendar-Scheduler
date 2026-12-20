import { useEffect, useState } from "react";
import {
  createEventTypeApi,
  deleteEventTypeApi,
  listEventTypesApi,
  updateEventTypeApi,
} from "../api/eventTypes";
import EventTypeCard from "../components/EventTypeCard";
import EventTypeModal from "../components/EventTypeModal";
import { useAuth } from "../hooks/useAuth";
import { parseApiError } from "../utils/errors";

export default function EventTypesPage() {
  const { user } = useAuth();
  const [eventTypes, setEventTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEventType, setEditingEventType] = useState(null);

  async function loadEventTypes() {
    setLoading(true);
    setError("");
    try {
      const items = await listEventTypesApi();
      setEventTypes(items);
    } catch (err) {
      setError(parseApiError(err, "Failed to load event types.").message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadEventTypes();
  }, []);

  function openCreateModal() {
    setEditingEventType(null);
    setModalOpen(true);
  }

  function openEditModal(eventType) {
    setEditingEventType(eventType);
    setModalOpen(true);
  }

  async function handleSave(payload) {
    if (editingEventType) {
      const updated = await updateEventTypeApi(editingEventType.id, payload);
      setEventTypes((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
    } else {
      const created = await createEventTypeApi(payload);
      setEventTypes((prev) =>
        [...prev, created].sort((a, b) => a.title.localeCompare(b.title))
      );
    }
  }

  async function handleDelete(id) {
    setError("");
    setDeletingId(id);
    try {
      await deleteEventTypeApi(id);
      setEventTypes((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(parseApiError(err, "Failed to delete event type.").message);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Event Types</h1>
          <p className="mt-1 text-sm text-slate-600">
            Create and manage the meeting types guests will be able to book.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700"
        >
          + New Event Type
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-6 flex items-center justify-between gap-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={loadEventTypes}
            className="shrink-0 font-medium underline"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="mt-8 rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading event types...
        </div>
      ) : eventTypes.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <h2 className="text-base font-semibold text-slate-900">
            No event types yet
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Create your first meeting type (like a 30-minute intro call) to get
            started.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-4 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Create Event Type
          </button>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {eventTypes.map((eventType) => (
            <EventTypeCard
              key={eventType.id}
              eventType={eventType}
              username={user?.username || "you"}
              onEdit={openEditModal}
              onDelete={handleDelete}
              deleting={deletingId === eventType.id}
            />
          ))}
        </div>
      )}

      {modalOpen && (
        <EventTypeModal
          eventType={editingEventType}
          onClose={() => setModalOpen(false)}
          onSave={handleSave}
        />
      )}
    </main>
  );
}
