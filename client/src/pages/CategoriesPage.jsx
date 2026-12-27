import { useEffect, useState } from "react";
import {
  createCategoryApi,
  deleteCategoryApi,
  listCategoriesApi,
  updateCategoryApi,
} from "../api/categories";
import {
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  Skeleton,
} from "../components/ui";
import { CheckIcon, EditIcon, PlusIcon, TrashIcon } from "../components/ui/Icons";
import { parseApiError } from "../utils/errors";

// Seashell garnet afternoon palette swatches for NEW categories
const PALETTE_SWATCHES = [
  { hex: "#09a1a1", name: "Teal" },
  { hex: "#5484a4", name: "Steel blue" },
  { hex: "#f6c992", name: "Peach" },
  { hex: "#f76c82", name: "Coral" },
  { hex: "#d396a6", name: "Dusty rose" },
  { hex: "#30525c", name: "Deep teal" },
  { hex: "#acc0d3", name: "Sky" },
];

const DEFAULT_COLOR = PALETTE_SWATCHES[0].hex;

export default function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState("");
  const [color, setColor] = useState(DEFAULT_COLOR);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const [deletingId, setDeletingId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  async function loadCategories() {
    setLoading(true);
    setError("");
    try {
      const items = await listCategoriesApi();
      setCategories(items);
    } catch (err) {
      setError(parseApiError(err, "Failed to load categories.").message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCategories();
  }, []);

  function resetForm() {
    setEditingId(null);
    setName("");
    setColor(DEFAULT_COLOR);
    setFormError("");
    setFieldErrors({});
  }

  function startEdit(category) {
    setEditingId(category.id);
    setName(category.name);
    setColor(category.color);
    setFormError("");
    setFieldErrors({});
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");
    setFieldErrors({});
    setSubmitting(true);

    try {
      if (editingId) {
        const updated = await updateCategoryApi(editingId, { name, color });
        setCategories((prev) =>
          prev
            .map((item) => (item.id === updated.id ? updated : item))
            .sort((a, b) => a.name.localeCompare(b.name))
        );
      } else {
        const created = await createCategoryApi({ name, color });
        setCategories((prev) =>
          [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
        );
      }
      resetForm();
    } catch (err) {
      const parsed = parseApiError(err, "Could not save category.");
      setFormError(parsed.message);
      setFieldErrors(parsed.fieldErrors);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id) {
    setError("");
    setDeletingId(id);
    try {
      await deleteCategoryApi(id);
      setCategories((prev) => prev.filter((item) => item.id !== id));
      if (editingId === id) resetForm();
      setConfirmDeleteId(null);
    } catch (err) {
      setError(parseApiError(err, "Failed to delete category.").message);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <PageHeader
        title="Categories"
        subtitle="Color-code your DSA, classes, revision, and rest blocks."
      />

      <Card solid className="p-6">
        <h2 className="font-display text-base font-semibold text-ink-strong dark:text-[#F4F1EA]">
          {editingId ? "Edit category" : "New category"}
        </h2>

        {formError && (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-coral-300 bg-coral-50 px-3.5 py-2 text-sm text-coral-900 dark:border-[#7A3948] dark:bg-[#3D1F29] dark:text-[#FF9CAB]"
          >
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <Input
              id="category-name"
              label="Name"
              placeholder="e.g. System Design"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setFieldErrors((prev) => ({ ...prev, name: undefined }));
              }}
              error={fieldErrors.name}
              className="flex-1"
            />

            <div className="flex gap-2">
              <Button type="submit" loading={submitting}>
                {!submitting && !editingId && <PlusIcon className="h-4 w-4" />}
                {submitting
                  ? "Saving..."
                  : editingId
                    ? "Save changes"
                    : "Add category"}
              </Button>
              {editingId && (
                <Button variant="secondary" onClick={resetForm}>
                  Cancel
                </Button>
              )}
            </div>
          </div>

          <div>
            <p className="text-sm font-medium text-ink dark:text-[#F4F1EA]">Color</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {PALETTE_SWATCHES.map((swatch) => {
                const selected =
                  color.toLowerCase() === swatch.hex.toLowerCase();
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    title={swatch.name}
                    aria-label={`Select color ${swatch.name}`}
                    onClick={() => {
                      setColor(swatch.hex);
                      setFieldErrors((prev) => ({ ...prev, color: undefined }));
                    }}
                    className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border transition hover:scale-110 ${
                      selected
                        ? "border-ink-strong ring-2 ring-brand-500 ring-offset-2 dark:border-[#F4F1EA] dark:ring-[#ACC0D3] dark:ring-offset-[#1A333A]"
                        : "border-black/10 dark:border-white/20"
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  >
                    {selected && (
                      <CheckIcon
                        className={`h-3.5 w-3.5 ${
                          swatch.hex === "#f6c992" || swatch.hex === "#acc0d3"
                            ? "text-ink-strong"
                            : "text-white"
                        }`}
                      />
                    )}
                  </button>
                );
              })}

              <label
                className="ml-2 flex cursor-pointer items-center gap-2 rounded-xl border border-sky-300 bg-white px-2.5 py-1 text-xs font-medium text-ink hover:bg-sky-50 dark:border-[#628490] dark:bg-[#224550] dark:text-[#F4F1EA] dark:hover:border-[#ACC0D3]"
                title="Pick a custom color"
              >
                <input
                  id="category-color"
                  type="color"
                  value={color}
                  onChange={(e) => {
                    setColor(e.target.value);
                    setFieldErrors((prev) => ({ ...prev, color: undefined }));
                  }}
                  className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <span className="font-mono">{color}</span>
              </label>
            </div>
            {fieldErrors.color && (
              <p className="mt-1 text-xs font-medium text-coral-700 dark:text-[#FF9CAB]">
                {fieldErrors.color}
              </p>
            )}
          </div>
        </form>
      </Card>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-4 rounded-2xl border border-coral-300 bg-coral-50 px-4 py-3 text-sm text-coral-900 dark:border-[#7A3948] dark:bg-[#3D1F29] dark:text-[#FF9CAB]"
        >
          <span>{error}</span>
          <Button variant="dangerOutline" size="sm" onClick={loadCategories}>
            Retry
          </Button>
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} className="space-y-3 p-5">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-8 w-full" />
            </Card>
          ))}
        </div>
      ) : categories.length === 0 ? (
        <EmptyState
          title="No categories yet"
          description="Add a category above to organize your study blocks with color."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((category) => (
            <Card
              key={category.id}
              className="flex flex-col justify-between p-5 transition hover:-translate-y-0.5 hover:shadow-(--shadow-lift) dark:hover:bg-[#224550] dark:hover:shadow-none"
            >
              <div className="flex items-center gap-3">
                <span
                  className="h-5 w-5 shrink-0 rounded-full border border-black/10 shadow-xs dark:border-white/20"
                  style={{ backgroundColor: category.color }}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <h3 className="truncate font-display text-base font-semibold text-ink-strong dark:text-[#F4F1EA]">
                    {category.name}
                  </h3>
                  <p className="font-mono text-xs text-muted dark:text-[#ACC0D3]">
                    {category.color}
                  </p>
                </div>
              </div>

              <div className="mt-4 border-t border-sky-100 pt-3 dark:border-[#ACC0D3]/12">
                {confirmDeleteId === category.id ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-coral-900 dark:text-[#FF9CAB]">
                      Delete?
                    </span>
                    <div className="flex gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={deletingId === category.id}
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        Cancel
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        loading={deletingId === category.id}
                        onClick={() => handleDelete(category.id)}
                      >
                        Confirm
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => startEdit(category)}
                    >
                      <EditIcon className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                    <Button
                      variant="dangerOutline"
                      size="sm"
                      onClick={() => setConfirmDeleteId(category.id)}
                    >
                      <TrashIcon className="h-3.5 w-3.5" />
                      Delete
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
