import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import AuthSplitLayout from "../components/ui/AuthSplitLayout";
import { Button, Card, Input } from "../components/ui";
import { EyeIcon, EyeOffIcon } from "../components/ui/Icons";
import { useAuth } from "../hooks/useAuth";
import { parseApiError } from "../utils/errors";

export default function LoginPage() {
  const { user, login, loading } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ email: "", password: "" });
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
      await login(form);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      const parsed = parseApiError(err, "Unable to log in. Please try again.");
      setError(parsed.message);
      setFieldErrors(parsed.fieldErrors);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthSplitLayout>
      <Card solid className="p-7 sm:p-8">
        <h2 className="text-2xl font-semibold text-ink-strong dark:text-[#F7EEE5]">
          Welcome back
        </h2>
        <p className="mt-1 text-sm text-muted dark:text-[#C9A8AA]">
          Sign in to pick up where your study week left off.
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-coral-300 bg-coral-50 px-3.5 py-2.5 text-sm text-coral-900 dark:border-[#7D3A46] dark:bg-[#3A1C23] dark:text-[#FF9E9E]"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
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
              autoComplete="current-password"
              required
              placeholder="Enter your password"
              value={form.password}
              onChange={handleChange}
              error={fieldErrors.password}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute top-[34px] right-2.5 rounded-lg p-1 text-muted transition hover:bg-sky-100 hover:text-ink-strong dark:text-[#DDAEAD] dark:hover:bg-[#4A2E3A] dark:hover:text-[#F7EEE5]"
            >
              {showPassword ? (
                <EyeOffIcon className="h-4 w-4" />
              ) : (
                <EyeIcon className="h-4 w-4" />
              )}
            </button>
          </div>

          <Button
            type="submit"
            loading={submitting}
            className="w-full"
            size="lg"
          >
            {submitting ? "Signing in..." : "Sign in"}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted dark:text-[#C9A8AA]">
          New here?{" "}
          <Link
            to="/register"
            className="font-medium text-steel-700 underline decoration-steel-300 underline-offset-2 hover:text-ink-strong dark:text-[#DDAEAD] dark:decoration-[#DDAEAD]/50 dark:hover:text-[#F7EEE5]"
          >
            Create your account
          </Link>
        </p>
      </Card>
    </AuthSplitLayout>
  );
}
