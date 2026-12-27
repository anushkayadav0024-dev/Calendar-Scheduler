import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { DateTime } from "luxon";
import AuthSplitLayout from "../components/ui/AuthSplitLayout";
import { Badge, Button, Card, Input } from "../components/ui";
import { EyeIcon, EyeOffIcon } from "../components/ui/Icons";
import { useAuth } from "../hooks/useAuth";
import { parseApiError } from "../utils/errors";

export default function RegisterPage() {
  const { user, register, loading } = useAuth();
  const navigate = useNavigate();
  const detectedTimezone = DateTime.local().zoneName || "UTC";

  const [form, setForm] = useState({
    name: "",
    email: "",
    username: "",
    password: "",
    timezone: detectedTimezone,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) {
    return <Navigate to="/dashboard" replace />;
  }

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setFieldErrors({});
    setSubmitting(true);

    try {
      await register(form);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      const parsed = parseApiError(err, "Unable to create your account.");
      setError(parsed.message);
      setFieldErrors(parsed.fieldErrors);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthSplitLayout>
      <Card solid className="p-7 sm:p-8">
        <h2 className="text-2xl font-semibold text-ink-strong dark:text-[#F4F1EA]">
          Create your account
        </h2>
        <p className="mt-1 text-sm text-muted dark:text-[#ACC0D3]">
          Set up your personal study planner in under a minute.
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-coral-300 bg-coral-50 px-3.5 py-2.5 text-sm text-coral-900 dark:border-[#7A3948] dark:bg-[#3D1F29] dark:text-[#FF9CAB]"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          <Input
            id="name"
            name="name"
            type="text"
            label="Full name"
            autoComplete="name"
            required
            placeholder="Anushka Yadav"
            value={form.name}
            onChange={handleChange}
            error={fieldErrors.name}
          />

          <Input
            id="username"
            name="username"
            type="text"
            label="Username"
            required
            placeholder="e.g. anushka-dev"
            hint="Lowercase letters, numbers, and hyphens only."
            value={form.username}
            onChange={handleChange}
            error={fieldErrors.username}
          />

          <Input
            id="email"
            name="email"
            type="email"
            label="Email"
            autoComplete="email"
            required
            placeholder="you@college.edu"
            value={form.email}
            onChange={handleChange}
            error={fieldErrors.email}
          />

          <div className="relative">
            <Input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              label="Password"
              autoComplete="new-password"
              required
              hint="At least 8 characters."
              placeholder="Choose a strong password"
              value={form.password}
              onChange={handleChange}
              error={fieldErrors.password}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute top-[34px] right-2.5 rounded-lg p-1 text-muted transition hover:bg-sky-100 hover:text-ink-strong dark:text-[#ACC0D3] dark:hover:bg-[#30525C] dark:hover:text-[#F4F1EA]"
            >
              {showPassword ? (
                <EyeOffIcon className="h-4 w-4" />
              ) : (
                <EyeIcon className="h-4 w-4" />
              )}
            </button>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-muted dark:text-[#ACC0D3]">
              Detected timezone
            </span>
            <Badge tone="sky">{form.timezone}</Badge>
          </div>

          <Button
            type="submit"
            loading={submitting}
            className="w-full"
            size="lg"
          >
            {submitting ? "Creating account..." : "Create account"}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted dark:text-[#ACC0D3]">
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-medium text-steel-700 underline decoration-steel-300 underline-offset-2 hover:text-ink-strong dark:text-[#8FE3E3] dark:decoration-[#8FE3E3]/50 dark:hover:text-[#F4F1EA]"
          >
            Sign in
          </Link>
        </p>
      </Card>
    </AuthSplitLayout>
  );
}
