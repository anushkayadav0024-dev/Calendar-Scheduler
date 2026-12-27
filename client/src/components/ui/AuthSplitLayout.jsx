import { CalendarIcon, CheckIcon } from "./Icons";

export default function AuthSplitLayout({ children }) {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10 sm:px-6">
      <div className="page-enter grid w-full max-w-4xl items-center gap-8 lg:grid-cols-2 lg:gap-12">
        {/* Left pitch panel (hidden on small mobile to keep form front & center) */}
        <section className="hidden space-y-6 lg:block">
          <div className="inline-flex items-center gap-2.5 rounded-2xl border border-sky-200 bg-white/80 px-3.5 py-2 shadow-(--shadow-soft) backdrop-blur-md dark:border-[#4A2E3A] dark:bg-[#28171E]/90 dark:shadow-none">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-600 text-white dark:bg-[#713B4B] dark:text-[#F7EEE5]">
              <CalendarIcon className="h-4 w-4" />
            </span>
            <span className="font-display text-sm font-semibold text-ink-strong dark:text-[#F7EEE5]">
              Student Planner
            </span>
          </div>

          <h1 className="text-3xl font-semibold leading-tight text-ink-strong dark:text-[#F7EEE5]">
            Plan calm, focused study weeks without double-booking yourself.
          </h1>

          <ul className="space-y-3 text-sm text-ink dark:text-[#F7EEE5]">
            {[
              "Time-block DSA, classes, and revision with conflict warnings",
              "Repeat habits across Mon–Fri and keep your next 7 days full",
              "Track weekly hours done with browser & email reminders",
            ].map((text) => (
              <li key={text} className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-800 dark:bg-[#713B4B] dark:text-[#F7EEE5]">
                  <CheckIcon className="h-3 w-3" />
                </span>
                <span>{text}</span>
              </li>
            ))}
          </ul>

          {/* Inline SVG planner illustration */}
          <div className="rounded-2xl border border-sky-200 bg-white/75 p-4 shadow-(--shadow-soft) backdrop-blur-md dark:border-[#4A2E3A] dark:bg-[#28171E]/90 dark:shadow-none">
            <svg
              viewBox="0 0 360 155"
              className="w-full"
              fill="none"
              aria-hidden="true"
            >
              <rect x="6" y="6" width="348" height="143" rx="14" className="fill-[#F2F6FA] dark:fill-[#1E1217]" />
              <rect x="18" y="18" width="96" height="119" rx="10" className="fill-white dark:fill-[#28171E]" />
              <rect x="130" y="18" width="96" height="119" rx="10" className="fill-[#FEF6EC] stroke-[#F6C992] dark:fill-[#33202A] dark:stroke-[#F2B66D]/50" />
              <rect x="242" y="18" width="96" height="119" rx="10" className="fill-white dark:fill-[#28171E]" />
              {/* Day headers */}
              <rect x="30" y="28" width="44" height="7" rx="3.5" className="fill-[#ACC0D3] dark:fill-[#4A2E3A]" />
              <rect x="142" y="28" width="48" height="7" rx="3.5" className="fill-[#077A7A] dark:fill-[#F2B66D]" />
              <rect x="254" y="28" width="44" height="7" rx="3.5" className="fill-[#ACC0D3] dark:fill-[#4A2E3A]" />
              {/* Task blocks */}
              <rect x="28" y="48" width="76" height="32" rx="6" className="fill-[#E6F6F6] dark:fill-[#1B3330]" />
              <rect x="28" y="48" width="4" height="32" rx="2" className="fill-[#09A1A1] dark:fill-[#6FCDB8]" />
              <rect x="38" y="57" width="46" height="5" rx="2.5" className="fill-[#30525C] opacity-70 dark:fill-[#F7EEE5]" />
              <rect x="38" y="67" width="30" height="4" rx="2" className="fill-[#4A6670] opacity-50 dark:fill-[#C9A8AA]" />

              <rect x="28" y="88" width="76" height="38" rx="6" className="fill-[#F9EFF2] dark:fill-[#462530]" />
              <rect x="28" y="88" width="4" height="38" rx="2" className="fill-[#D396A6] dark:fill-[#DDAEAD]" />
              <rect x="38" y="98" width="52" height="5" rx="2.5" className="fill-[#30525C] opacity-70 dark:fill-[#F7EEE5]" />

              <rect x="140" y="46" width="76" height="40" rx="6" className="fill-white dark:fill-[#1F2A3A]" />
              <rect x="140" y="46" width="4" height="40" rx="2" className="fill-[#5484A4] dark:fill-[#8DB5E0]" />
              <rect x="150" y="57" width="50" height="5" rx="2.5" className="fill-[#30525C] opacity-75 dark:fill-[#F7EEE5]" />
              <rect x="150" y="68" width="34" height="4" rx="2" className="fill-[#4A6670] opacity-50 dark:fill-[#C9A8AA]" />
              {/* Coral "now" line */}
              <circle cx="140" cy="100" r="3.5" className="fill-[#F76C82] dark:fill-[#FF7B7B]" />
              <rect x="143" y="99" width="75" height="2" rx="1" className="fill-[#F76C82] dark:fill-[#FF7B7B]" />

              <rect x="252" y="54" width="76" height="34" rx="6" className="fill-[#E6F6F6] dark:fill-[#1B3330]" />
              <rect x="252" y="54" width="4" height="34" rx="2" className="fill-[#09A1A1] dark:fill-[#6FCDB8]" />
              <rect x="262" y="64" width="44" height="5" rx="2.5" className="fill-[#30525C] opacity-70 dark:fill-[#F7EEE5]" />

              <rect x="252" y="98" width="76" height="26" rx="6" className="fill-[#FDECEF] dark:fill-[#3A1C23]" />
              <rect x="252" y="98" width="4" height="26" rx="2" className="fill-[#F76C82] dark:fill-[#FF7B7B]" />
              <rect x="262" y="108" width="40" height="5" rx="2.5" className="fill-[#6E2B3A] opacity-70 dark:fill-[#FF9E9E]" />
            </svg>
          </div>
        </section>

        {/* Right form card */}
        <section className="w-full">{children}</section>
      </div>
    </div>
  );
}
