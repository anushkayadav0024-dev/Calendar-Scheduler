import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { useTheme } from "../hooks/useTheme";
import {
  CalendarIcon,
  ChartIcon,
  HomeIcon,
  LogoutIcon,
  MoonIcon,
  SettingsIcon,
  SunIcon,
  TagIcon,
} from "./ui/Icons";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", Icon: HomeIcon },
  { to: "/planner", label: "Planner", Icon: CalendarIcon },
  { to: "/summary", label: "Summary", Icon: ChartIcon },
  { to: "/categories", label: "Categories", Icon: TagIcon },
  { to: "/settings", label: "Settings", Icon: SettingsIcon },
];

function getInitials(name) {
  if (!name) return "U";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

export default function Navbar() {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  return (
    <>
      {/* Desktop Left Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-sky-200/90 bg-white/85 px-4 py-5 backdrop-blur-md dark:border-[#30525C] dark:bg-[#1A333A] md:flex">
        <div className="flex items-center justify-between gap-2">
          <NavLink
            to="/dashboard"
            className="flex min-w-0 items-center gap-2.5 rounded-xl px-1.5 py-1.5"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm dark:bg-[#09A1A1] dark:text-[#0B1F24] dark:shadow-none">
              <CalendarIcon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-semibold text-ink-strong dark:text-[#F4F1EA]">
                Student Planner
              </p>
              <p className="truncate text-[11px] text-muted dark:text-[#ACC0D3]">
                Seashell Edition
              </p>
            </div>
          </NavLink>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            title={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-sky-200 bg-white/70 text-ink transition hover:bg-sky-100 dark:border-[#30525C] dark:bg-[#224550] dark:text-[#F6C992] dark:hover:border-[#5484A4]"
          >
            {isDark ? (
              <SunIcon className="h-4 w-4" />
            ) : (
              <MoonIcon className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav className="mt-7 flex-1 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition duration-150 ${
                  isActive
                    ? "bg-brand-50 text-brand-800 shadow-xs ring-1 ring-brand-200/80 dark:bg-[#09A1A1]/20 dark:text-[#8FE3E3] dark:shadow-none dark:ring-[#09A1A1]/40"
                    : "text-ink hover:bg-sky-100/70 hover:text-ink-strong dark:text-[#ACC0D3] dark:hover:bg-[#224550] dark:hover:text-[#F4F1EA]"
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto space-y-2 border-t border-sky-200/70 pt-4 dark:border-[#ACC0D3]/12">
          {user && (
            <div className="flex items-center gap-2.5 rounded-xl bg-peach-50/80 px-2.5 py-2 dark:border dark:border-[#30525C] dark:bg-[#224550]">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-peach-300 text-xs font-bold text-ink-strong dark:bg-[#F6C992]/20 dark:text-[#FBE2BF]">
                {getInitials(user.name)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-ink-strong dark:text-[#F4F1EA]">
                  {user.name}
                </p>
                <p className="truncate text-[11px] text-muted dark:text-[#ACC0D3]">
                  @{user.username}
                </p>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-muted transition hover:bg-coral-50 hover:text-coral-900 dark:text-[#ACC0D3] dark:hover:bg-[#3D1F29] dark:hover:text-[#FF9CAB]"
          >
            <LogoutIcon className="h-4 w-4 shrink-0" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Mobile Top Mini Bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-sky-200/90 bg-white/88 px-4 py-2.5 backdrop-blur-md dark:border-[#30525C] dark:bg-[#1A333A] md:hidden">
        <NavLink to="/dashboard" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white dark:bg-[#09A1A1] dark:text-[#0B1F24]">
            <CalendarIcon className="h-4 w-4" />
          </span>
          <span className="font-display text-sm font-semibold text-ink-strong dark:text-[#F4F1EA]">
            Student Planner
          </span>
        </NavLink>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-sky-200 bg-white text-ink dark:border-[#30525C] dark:bg-[#224550] dark:text-[#F6C992]"
          >
            {isDark ? (
              <SunIcon className="h-4 w-4" />
            ) : (
              <MoonIcon className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Logout"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-sky-200 bg-white px-2.5 py-1.5 text-xs font-medium text-ink dark:border-[#30525C] dark:bg-[#224550] dark:text-[#F4F1EA]"
          >
            <LogoutIcon className="h-3.5 w-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </header>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-sky-200/90 bg-white/92 px-1 py-1.5 backdrop-blur-md dark:border-[#30525C] dark:bg-[#1A333A] md:hidden"
      >
        {NAV_ITEMS.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[10px] font-medium transition ${
                isActive
                  ? "bg-brand-50 text-brand-800 dark:bg-[#09A1A1]/20 dark:text-[#8FE3E3]"
                  : "text-muted hover:text-ink-strong dark:text-[#ACC0D3] dark:hover:text-[#F4F1EA]"
              }`
            }
          >
            <Icon className="h-4 w-4" />
            <span className="truncate">{label}</span>
          </NavLink>
        ))}
      </nav>
    </>
  );
}
