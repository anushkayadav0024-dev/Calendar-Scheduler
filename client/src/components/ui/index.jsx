import { useEffect } from "react";
import { CheckIcon, WarningIcon, XIcon } from "./Icons";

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
      "bg-brand-600 text-white shadow-sm hover:bg-brand-700 active:scale-[0.98] dark:bg-[#09A1A1] dark:text-[#0B1F24] dark:shadow-none dark:hover:bg-[#14B5B5] dark:active:bg-[#089494] dark:active:text-[#071519]",
    secondary:
      "border border-sky-300 bg-white/90 text-ink hover:bg-sky-50 hover:border-steel-500 active:scale-[0.98] dark:border-[#5484A4] dark:bg-transparent dark:text-[#8FE3E3] dark:hover:border-[#8FE3E3] dark:hover:bg-[#224550] dark:hover:text-[#F4F1EA]",
    ghost:
      "bg-transparent text-ink hover:bg-sky-100/70 active:scale-[0.98] dark:text-[#ACC0D3] dark:hover:bg-[#224550] dark:hover:text-[#F4F1EA]",
    danger:
      "bg-coral-700 text-white shadow-sm hover:bg-coral-900 active:scale-[0.98] dark:bg-[#F76C82] dark:text-[#0B1F24] dark:shadow-none dark:hover:bg-[#FA8497]",
    dangerOutline:
      "border border-coral-300 bg-white text-coral-900 hover:bg-coral-50 active:scale-[0.98] dark:border-[#B55466] dark:bg-transparent dark:text-[#FF9CAB] dark:hover:bg-[#3D1F29] dark:hover:border-[#F76C82]",
    peach:
      "bg-peach-200 text-ink-strong hover:bg-peach-300 active:scale-[0.98] dark:bg-[#332F25] dark:text-[#FBE2BF] dark:border dark:border-[#7A6141] dark:hover:bg-[#413B2E]",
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
      className={`rounded-2xl border border-sky-200 shadow-(--shadow-soft) dark:border-[#30525C] dark:shadow-none ${
        solid
          ? "bg-white/95 dark:bg-[#1A333A]"
          : "bg-white/82 backdrop-blur-md dark:bg-[#1A333A]/88"
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function Badge({ tone = "brand", className = "", children }) {
  const tones = {
    brand:
      "bg-brand-50 text-brand-800 border-brand-200 dark:bg-[#09A1A1]/20 dark:text-[#8FE3E3] dark:border-[#09A1A1]/45",
    sage:
      "bg-brand-50 text-brand-800 border-brand-200 dark:bg-[#09A1A1]/20 dark:text-[#8FE3E3] dark:border-[#09A1A1]/45",
    peach:
      "bg-peach-100 text-ink-strong border-peach-300 dark:bg-[#332F25] dark:text-[#FBE2BF] dark:border-[#7A6141]",
    coral:
      "bg-coral-50 text-coral-900 border-coral-300 dark:bg-[#3D1F29] dark:text-[#FF9CAB] dark:border-[#7A3948]",
    sky: "bg-sky-100 text-ink border-sky-300 dark:bg-[#1F3947] dark:text-[#ACC0D3] dark:border-[#5484A4]/60",
    rose: "bg-rose-50 text-rose-600 border-rose-300 dark:bg-[#342934] dark:text-[#E5BAC6] dark:border-[#7A5563]",
    neutral:
      "bg-slate-100 text-muted border-slate-200 dark:bg-[#224550] dark:text-[#ACC0D3] dark:border-[#30525C]",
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
  "mt-1 w-full rounded-xl border border-sky-300 bg-white px-3 py-2 text-sm text-ink-strong placeholder:text-muted-light transition focus:border-brand-600 focus:ring-2 focus:ring-brand-200 focus:outline-none disabled:cursor-not-allowed disabled:opacity-65 dark:border-[#628490] dark:bg-[#224550] dark:text-[#F4F1EA] dark:placeholder:text-[#9AB3C0] dark:focus:border-[#ACC0D3] dark:focus:ring-[#ACC0D3]/30 dark:disabled:text-[#8BA2AE]";

export function Input({ label, id, error, hint, className = "", ...props }) {
  return (
    <div className={className}>
      {label && (
        <label
          htmlFor={id}
          className="block text-sm font-medium text-ink dark:text-[#F4F1EA]"
        >
          {label}
        </label>
      )}
      <input id={id} className={fieldBase} {...props} />
      {hint && !error && (
        <p className="mt-1 text-xs text-muted dark:text-[#ACC0D3]">{hint}</p>
      )}
      {error && (
        <p className="mt-1 text-xs font-medium text-coral-700 dark:text-[#FF9CAB]">
          {error}
        </p>
      )}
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
        <label
          htmlFor={id}
          className="block text-sm font-medium text-ink dark:text-[#F4F1EA]"
        >
          {label}
        </label>
      )}
      <select id={id} className={fieldBase} {...props}>
        {children}
      </select>
      {error && (
        <p className="mt-1 text-xs font-medium text-coral-700 dark:text-[#FF9CAB]">
          {error}
        </p>
      )}
    </div>
  );
}

export function Textarea({ label, id, error, className = "", ...props }) {
  return (
    <div className={className}>
      {label && (
        <label
          htmlFor={id}
          className="block text-sm font-medium text-ink dark:text-[#F4F1EA]"
        >
          {label}
        </label>
      )}
      <textarea id={id} className={fieldBase} {...props} />
      {error && (
        <p className="mt-1 text-xs font-medium text-coral-700 dark:text-[#FF9CAB]">
          {error}
        </p>
      )}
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-strong/40 p-4 backdrop-blur-[2px] dark:bg-[#0B1F24]/75"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        className={`modal-in max-h-[90vh] w-full ${maxWidth} overflow-y-auto rounded-2xl border border-sky-200 bg-white p-6 shadow-(--shadow-lift) dark:border-[#30525C] dark:bg-[#224550] dark:shadow-none`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-sky-100 pb-3 dark:border-[#ACC0D3]/12">
          <h2 className="text-lg font-semibold text-ink-strong dark:text-[#F4F1EA]">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-muted transition hover:bg-sky-100 hover:text-ink-strong dark:text-[#ACC0D3] dark:hover:bg-[#30525C] dark:hover:text-[#F4F1EA]"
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
      ? "border-coral-300 bg-coral-50 text-coral-900 dark:border-[#7A6141] dark:border-l-4 dark:border-l-[#F6C992] dark:bg-[#224550] dark:text-[#FBE2BF]"
      : tone === "error"
        ? "border-coral-500 bg-coral-700 text-white dark:border-[#7A3948] dark:border-l-4 dark:border-l-[#F76C82] dark:bg-[#224550] dark:text-[#FF9CAB]"
        : "border-brand-200 bg-brand-50 text-brand-800 dark:border-[#09A1A1]/50 dark:border-l-4 dark:border-l-[#09A1A1] dark:bg-[#224550] dark:text-[#8FE3E3]";

  return (
    <div
      role="status"
      className={`toast-in fixed right-5 bottom-20 z-50 flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium shadow-(--shadow-lift) dark:shadow-none md:bottom-5 ${styles}`}
    >
      {tone === "warning" || tone === "error" ? (
        <WarningIcon className="h-4 w-4 shrink-0" />
      ) : (
        <CheckIcon className="h-4 w-4 shrink-0" />
      )}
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
      className={`animate-pulse rounded-lg bg-sky-100 dark:animate-none dark:bg-[#1A333A] dark:skeleton-shimmer ${className}`}
    />
  );
}

export function ProgressBar({ value = 0, color, className = "" }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      className={`h-2.5 w-full overflow-hidden rounded-full bg-sky-100 dark:bg-[#224550] ${className}`}
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={`h-full rounded-full transition-all duration-500 ease-out ${
          color
            ? ""
            : "bg-[#09A1A1] dark:bg-gradient-to-r dark:from-[#09A1A1] dark:to-[#ACC0D3]"
        }`}
        style={color ? { width: `${pct}%`, backgroundColor: color } : { width: `${pct}%` }}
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
        <defs>
          <linearGradient id="seashell-ring-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#09A1A1" />
            <stop offset="100%" stopColor="#ACC0D3" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          className="stroke-[#E6EDF3] dark:stroke-[#224550]"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          className="stroke-[#09A1A1] transition-all duration-700 ease-out dark:stroke-[url(#seashell-ring-grad)]"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
        />
      </svg>
      <span className="absolute text-lg font-bold text-ink-strong dark:text-[#F4F1EA]">
        {pct}%
      </span>
    </div>
  );
}

export function EmptyState({ title, description, action, className = "" }) {
  return (
    <div
      className={`flex flex-col items-center rounded-2xl border border-dashed border-sky-300 bg-white/80 px-6 py-10 text-center backdrop-blur-sm dark:border-[#ACC0D3]/30 dark:bg-[#1A333A]/85 ${className}`}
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
        <rect x="8" y="14" width="72" height="50" rx="10" className="fill-[#E6EDF3] dark:fill-[#224550]" />
        <rect x="14" y="20" width="60" height="38" rx="6" className="fill-white dark:fill-[#1A333A] dark:stroke-[#30525C]" />
        <rect x="20" y="28" width="22" height="6" rx="3" className="fill-[#F6C992] dark:fill-[#F6C992]/80" />
        <rect x="20" y="40" width="46" height="5" rx="2.5" className="fill-[#ACC0D3] dark:fill-[#ACC0D3]/65" />
        <rect x="20" y="49" width="32" height="5" rx="2.5" className="fill-[#D396A6] dark:fill-[#D396A6]/75" />
        <circle cx="64" cy="28" r="6" className="fill-[#09A1A1] opacity-85 dark:fill-[#09A1A1]" />
      </svg>
      <h3 className="text-base font-semibold text-ink-strong dark:text-[#F4F1EA]">
        {title}
      </h3>
      {description && (
        <p className="mt-1 max-w-sm text-sm text-muted dark:text-[#ACC0D3]">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink-strong sm:text-3xl dark:text-[#F4F1EA]">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1 text-sm text-muted dark:text-[#ACC0D3]">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
