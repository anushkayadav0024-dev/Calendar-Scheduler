import { useEffect } from "react";
import { XIcon } from "./Icons";

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  className = "",
  type = "button",
  children,
  ...props
}) {
  const variants = {
    primary:
      "bg-brand-600 text-white shadow-sm hover:bg-brand-700 active:scale-[0.98]",
    secondary:
      "border border-sky-300 bg-white/90 text-ink hover:bg-sky-50 hover:border-steel-500 active:scale-[0.98]",
    ghost:
      "bg-transparent text-ink hover:bg-sky-100/70 active:scale-[0.98]",
    danger:
      "bg-coral-700 text-white shadow-sm hover:bg-coral-900 active:scale-[0.98]",
    dangerOutline:
      "border border-coral-300 bg-white text-coral-900 hover:bg-coral-50 active:scale-[0.98]",
    peach:
      "bg-peach-200 text-ink-strong hover:bg-peach-300 active:scale-[0.98]",
  };

  const sizes = {
    sm: "px-2.5 py-1.5 text-xs rounded-lg gap-1.5",
    md: "px-4 py-2 text-sm rounded-xl gap-2",
    lg: "px-5 py-2.5 text-sm rounded-xl gap-2",
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex cursor-pointer items-center justify-center font-medium transition duration-150 disabled:cursor-not-allowed disabled:opacity-60 ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {loading && <Spinner size="sm" />}
      {children}
    </button>
  );
}

export function Card({ className = "", solid = false, children, ...props }) {
  return (
    <div
      className={`rounded-2xl border border-sky-200 shadow-(--shadow-soft) ${
        solid ? "bg-white/95" : "bg-white/82 backdrop-blur-md"
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function Badge({ tone = "brand", className = "", children }) {
  const tones = {
    brand: "bg-brand-50 text-brand-800 border-brand-200",
    peach: "bg-peach-100 text-ink-strong border-peach-300",
    coral: "bg-coral-50 text-coral-900 border-coral-300",
    sky: "bg-sky-100 text-ink border-sky-300",
    rose: "bg-rose-50 text-rose-600 border-rose-300",
    neutral: "bg-slate-100 text-muted border-slate-200",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${tones[tone] || tones.brand} ${className}`}
    >
      {children}
    </span>
  );
}

const fieldBase =
  "mt-1 w-full rounded-xl border border-sky-300 bg-white px-3 py-2 text-sm text-ink-strong placeholder:text-muted-light transition focus:border-brand-600 focus:ring-2 focus:ring-brand-200 focus:outline-none";

export function Input({ label, id, error, hint, className = "", ...props }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-ink">
          {label}
        </label>
      )}
      <input id={id} className={fieldBase} {...props} />
      {hint && !error && <p className="mt-1 text-xs text-muted">{hint}</p>}
      {error && <p className="mt-1 text-xs font-medium text-coral-700">{error}</p>}
    </div>
  );
}

export function Select({
  label,
  id,
  error,
  className = "",
  children,
  ...props
}) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-ink">
          {label}
        </label>
      )}
      <select id={id} className={fieldBase} {...props}>
        {children}
      </select>
      {error && <p className="mt-1 text-xs font-medium text-coral-700">{error}</p>}
    </div>
  );
}

export function Textarea({ label, id, error, className = "", ...props }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-ink">
          {label}
        </label>
      )}
      <textarea id={id} className={fieldBase} {...props} />
      {error && <p className="mt-1 text-xs font-medium text-coral-700">{error}</p>}
    </div>
  );
}

export function Modal({ title, onClose, maxWidth = "max-w-lg", children }) {
  useEffect(() => {
    function handleKey(e) {
      if (e.key === "Escape") onClose?.();
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-strong/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        className={`modal-in max-h-[90vh] w-full ${maxWidth} overflow-y-auto rounded-2xl border border-sky-200 bg-white p-6 shadow-(--shadow-lift)`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-sky-100 pb-3">
          <h2 className="text-lg font-semibold text-ink-strong">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-muted transition hover:bg-sky-100 hover:text-ink-strong"
          >
            <XIcon className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}

export function Toast({ message, tone = "success", onDismiss }) {
  const styles =
    tone === "warning"
      ? "border-coral-300 bg-coral-50 text-coral-900"
      : tone === "error"
        ? "border-coral-500 bg-coral-700 text-white"
        : "border-brand-200 bg-brand-50 text-brand-800";

  return (
    <div
      role="status"
      className={`toast-in fixed right-5 bottom-20 z-50 flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium shadow-(--shadow-lift) md:bottom-5 ${styles}`}
    >
      <span>{message}</span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="rounded p-0.5 opacity-75 hover:opacity-100"
        >
          <XIcon className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

export function Spinner({ size = "md", className = "" }) {
  const dim = size === "sm" ? "h-4 w-4" : "h-6 w-6";
  return (
    <svg
      className={`animate-spin ${dim} ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="3"
      />
      <path
        className="opacity-90"
        fill="currentColor"
        d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z"
      />
    </svg>
  );
}

export function Skeleton({ className = "h-4 w-full" }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-lg bg-sky-100 ${className}`}
    />
  );
}

export function ProgressBar({ value = 0, color = "#09A1A1", className = "" }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      className={`h-2.5 w-full overflow-hidden rounded-full bg-sky-100 ${className}`}
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full rounded-full transition-all duration-500 ease-out"
        style={{ width: `${pct}%`, backgroundColor: color }}
      />
    </div>
  );
}

export function ProgressRing({ value = 0, size = 96, stroke = 9 }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#E6EDF3"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#09A1A1"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <span className="absolute text-lg font-bold text-ink-strong">{pct}%</span>
    </div>
  );
}

export function EmptyState({ title, description, action, className = "" }) {
  return (
    <div
      className={`flex flex-col items-center rounded-2xl border border-dashed border-sky-300 bg-white/80 px-6 py-10 text-center backdrop-blur-sm ${className}`}
    >
      {/* Simple inline SVG illustration */}
      <svg
        width="88"
        height="72"
        viewBox="0 0 88 72"
        fill="none"
        aria-hidden="true"
        className="mb-3"
      >
        <rect x="8" y="14" width="72" height="50" rx="10" fill="#E6EDF3" />
        <rect x="14" y="20" width="60" height="38" rx="6" fill="#FFFFFF" />
        <rect x="20" y="28" width="22" height="6" rx="3" fill="#F6C992" />
        <rect x="20" y="40" width="46" height="5" rx="2.5" fill="#ACC0D3" />
        <rect x="20" y="49" width="32" height="5" rx="2.5" fill="#D396A6" />
        <circle cx="64" cy="28" r="6" fill="#09A1A1" opacity="0.85" />
      </svg>
      <h3 className="text-base font-semibold text-ink-strong">{title}</h3>
      {description && (
        <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink-strong sm:text-3xl">
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
