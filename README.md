# Student Planner (`calendar-scheduler`)

A full-stack student study planner with time-blocked scheduling, recurring tasks, conflict warnings, weekly summaries, and browser/email reminders.

**Live demo:** [https://calendar-scheduler-bice.vercel.app](https://calendar-scheduler-bice.vercel.app)

![Node.js](https://img.shields.io/badge/Node.js-v22%20(local)-339933?logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/React-19.1-61DAFB?logo=react&logoColor=0B1F24)
![Prisma](https://img.shields.io/badge/Prisma-6.16-2D3748?logo=prisma&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-09A1A1)

<!-- TODO: Replace the Node badge version if your production runtime uses a different Node.js version. -->

## Screenshots

<!-- TODO: Capture and commit the screenshot files listed in docs/screenshots/README.txt. -->

| Light Mode (7-Day View) | Dark Mode (Seashell Night) |
| --- | --- |
| ![Planner rolling 7-day view in light theme](docs/screenshots/planner-7days-light.png) | ![Planner rolling 7-day view in dark theme](docs/screenshots/planner-7days-dark.png) |

| Dashboard | Weekly Summary |
| --- | --- |
| ![Dashboard Today view with progress ring and Next up card](docs/screenshots/dashboard.png) | ![Weekly Summary charts by day and category](docs/screenshots/summary.png) |

| Task Modal & Repeat Controls | Reminder Alert |
| --- | --- |
| ![Task modal with Repeat options and conflict warnings](docs/screenshots/task-modal-repeat.png) | ![In-app reminder notification card with Snooze and Mark done actions](docs/screenshots/reminder.png) |

| Mobile Layout | Optional Walkthrough |
| --- | --- |
| ![Mobile responsive planner view with bottom navigation](docs/screenshots/mobile.png) | ![Optional animated walkthrough of the student planner](docs/screenshots/demo.gif) |

## Features

### Planning & Calendar
- **Three views:** Rolling **7 days** (default on desktop), Monday–Sunday **Week**, and **Day** (default on mobile) with a side task list.
- **Time-blocked task grid:** Built from scratch with React and Tailwind CSS (06:00–24:00 grid, 30-minute click snapping, category color tinting, live "now" line).
- **Conflict detection:** Overlapping non-skipped tasks display side by side with a warning icon; saving is warned but never blocked, plus a debounced live conflict check inside the task modal.
- **Categories with colors:** Per-user CRUD categories with color swatches and custom hex picker; default categories are created on signup.
- **Suggest a time:** Finds up to 10 free contiguous slots within 06:00–24:00 over the next 7 days.

### Recurring & Rolling Plan
- **Recurring tasks:** Daily, weekdays (Mon–Fri), or custom ISO weekdays (Mon–Sun) with optional end date.
- **Per-occurrence control:** Delete one occurrence (marked `SKIPPED` so it is not regenerated), edit one task, edit this-and-future pending occurrences, or delete the whole series while keeping past and completed tasks.
- **7-day plan strip:** Shows planned task counts, hours, empty days, and the next empty day to fill; clicking a chip jumps/highlights that day.
- **Repeat, copy, and move unfinished:** Copy a day to another date, repeat a day onto up to 7 upcoming dates, or move pending tasks from earlier days to today/tomorrow with duplicate protection.

### Rules
- **No scheduling on past days:** Creating, moving, copying, repeating, or starting recurrences before today (in the user's timezone) is rejected with `400` on the server and dimmed/disabled in the UI.
- **Completion only from start time:** Tasks can be marked `DONE` only once their start moment (`date` + `startTime`) has arrived in the user's timezone. Past tasks remain allowed, `DONE → PENDING/SKIPPED` is always allowed, and shifting a `DONE` task forward resets it to `PENDING`.

### Insights
- **Dashboard:** Time-of-day greeting, completion ring, highlighted **Next up** task with countdown, today's checklist, 7-day strip, and weekly preview card.
- **Weekly summary:** Planned vs. done hours, completion percentage, comparison vs. previous week, Mon–Sun bar chart highlighting the best day, and per-category breakdown (skipped tasks excluded from planned totals).

### Reminders
- **Browser notifications & in-app alerts:** Polls `/api/reminders/due` every 30 seconds and on tab focus, with **Mark done**, **Snooze 5 min**, **Open planner**, **Dismiss**, and a Web Audio beep with persistent mute toggle.
- **Email reminders:** Optional background scheduler runs every 60 seconds via Nodemailer; if SMTP is unset, emails print as `DRY RUN` to the server console.
- **Settings page:** Searchable IANA timezone selector with live clock preview, default reminder lead time, email reminder toggle, browser notification permission controls, and test notification/email buttons.

### Experience
- **Themes:** **Light** (Seashell), **Dark** (Seashell Night), and **System** modes with a quick toggle and inline anti-flash script.
- **Animated background:** Subtle blurred ambient blobs with CSS drift and scroll parallax, disabled under `prefers-reduced-motion`.
- **Responsive layout:** Left sidebar on desktop, top bar + bottom tab bar on mobile.

## Tech Stack

| Layer | Technology (from `package.json` / repo) |
| --- | --- |
| Frontend | React `^19.1.1`, Vite `^7.1.5`, Tailwind CSS `^4.1.13` (`@tailwindcss/vite`), React Router DOM `^7.8.2`, Axios `^1.12.2`, Luxon `^3.7.2` |
| Backend | Node.js, Express `^5.3.0`, CORS `^2.8.6`, Helmet `^9.0.0`, `express-rate-limit` `^8.7.6`, `dotenv` `^18.0.10`, Zod `^4.6.7`, Luxon `^3.7.2` |
| Auth & Email | `jsonwebtoken` `^9.0.3`, `bcryptjs` `^3.0.3`, Nodemailer `^11.1.0` |
| Database | PostgreSQL (`provider = "postgresql"` in `server/prisma/schema.prisma`), Prisma ORM `^6.16.0` |
| Testing | Jest `^30.5.2` (unit + database integration tests using `TEST_DATABASE_URL`) |
| Tooling | npm monorepo (`client/` and `server/`), `node --watch` for dev server |
| Deployment | Vercel SPA rewrite (`client/vercel.json`) — see [Deployment](#deployment) for backend/DB notes |

## Architecture

```mermaid
flowchart LR
  Client["React + Vite Client\n(Axios, Luxon, Tailwind)"]
  API["Express 5 REST API\n(helmet, cors, rate-limit, zod, JWT)"]
  Services["Service Layer\n(auth, task, recurrence, planner,\nconflict, summary, reminder)"]
  Scheduler["Reminder Scheduler\n(setInterval, 60s)"]
  Mail["Mail Service\n(Nodemailer / DRY RUN)"]
  Prisma["Prisma Client"]
  DB[("PostgreSQL")]

  Client -->|HTTPS JSON + Bearer JWT| API
  API --> Services
  Services --> Prisma
  Scheduler --> Services
  Scheduler --> Mail
  Prisma --> DB
```

### Project Structure

```text
calendar-scheduler/
├── client/
│   ├── vercel.json
│   ├── vite.config.js           # Dev server port 5174 (strictPort)
│   ├── .env.example
│   └── src/
│       ├── api/                 # auth, axios, categories, planner, recurrences, reminders, summary, tasks
│       ├── components/          # Navbar, ProtectedRoute, ReminderProvider, TimezoneSelect, planner/, ui/
│       ├── hooks/               # useAuth, useNowClock, useTheme
│       ├── pages/               # DashboardPage, Planner, SummaryPage, CategoriesPage, SettingsPage, LoginPage, RegisterPage
│       └── utils/               # errors, time
├── server/
│   ├── jest.config.js           # setupFiles guard + testTimeout: 30000
│   ├── .env.example
│   ├── prisma/
│   │   ├── schema.prisma        # User, Category, Recurrence, Task
│   │   └── migrations/          # PostgreSQL migrations + migration_lock.toml
│   ├── scripts/                 # find-duplicates.js, fix-future-done.js
│   └── src/
│       ├── app.js               # Express app (trust proxy, helmet, cors, routes, error handler)
│       ├── index.js             # Entry point + reminder scheduler lifecycle
│       ├── controllers/         # Thin HTTP handlers
│       ├── middleware/          # auth, validate, errorHandler
│       ├── routes/              # auth, category, task, recurrence, planner, summary, reminder
│       ├── services/            # Business logic + mail.service + reminderScheduler
│       ├── tests/               # Jest tests + setupEnv.js safety guard
│       └── utils/               # appError, dateTime, prisma, Zod schemas
├── docs/
│   └── screenshots/             # Screenshots referenced by README
├── LICENSE
├── package.json                 # Root helper scripts
└── README.md
```

## Engineering Notes

- **Timezone-aware "today" and "now":** Every user stores an IANA `timezone` (`User.timezone`, default `"UTC"`). Both server rules and client UI compute local dates and current time via Luxon rather than relying on server or UTC dates.
- **Plain local date/time strings:** Planner dates and times are stored as `"YYYY-MM-DD"` and `"HH:mm"` strings (representing local wall-clock time in the user's timezone) to avoid unintended UTC day shifts when displaying or grouping tasks.
- **Interval-overlap conflict detection:** `conflict.service.js` compares minutes with `startA < endB && startB < endA`, so adjacent blocks (e.g., `10:00–11:00` and `11:00–12:00`) do not conflict and `SKIPPED` tasks are ignored.
- **Idempotent recurring generation:** `ensureHorizon` creates missing `PENDING` rows for today through `today + 28 days` using a unique index on `Task (recurrenceId, date)`. Deleting a single occurrence marks it `SKIPPED` so it is never regenerated.
- **Duplicate protection on copy and move:** `copy-day`, `move-unfinished`, `repeat-day`, and `resolve-unfinished` skip exact matches on `(title, startTime, endTime)` at the destination date and return `copied`/`moved`/`skipped` counts plus conflicts.
- **Server-enforced completion & scheduling rules:** Past-day scheduling and early `DONE` marking are enforced in `task.service.js` using a shared `checkCanMarkDone` helper and server time; the client mirrors the logic with a minute-ticking `useNowClock` hook for immediate UI feedback.
- **Exactly-once email reminders:** `reminderScheduler.js` runs every 60 seconds with an overlap guard, checks `reminderSentAt = null`, sets `reminderSentAt` after sending, and resets it to `null` whenever a task's date, time, or reminder lead time changes.

## Getting Started

### Prerequisites
- **Node.js** (`v22.21.0` used locally) and **npm**
- A **PostgreSQL** database for the app and a **separate PostgreSQL database** for running Jest tests

<!-- TODO: Confirm the minimum supported Node.js version and add an "engines" field to package.json if desired. -->

### 1. Clone & install dependencies

```bash
git clone https://github.com/anushkayadav0024-dev/Calendar-Scheduler.git
cd Calendar-Scheduler
npm --prefix server install
npm --prefix client install
```

### 2. Configure environment variables

Copy both example files and fill in your own values (never commit `.env` files):

- `server/.env.example` → `server/.env`
- `client/.env.example` → `client/.env`

| File | Variable | Purpose |
| --- | --- | --- |
| `server/.env` | `PORT` | HTTP port for the Express server (default `5000`) |
| `server/.env` | `DATABASE_URL` | PostgreSQL connection string for Prisma and the running API |
| `server/.env` | `TEST_DATABASE_URL` | Separate PostgreSQL URL required by Jest (`setupEnv.js` refuses to run if missing or equal to `DATABASE_URL`) |
| `server/.env` | `CLIENT_URL` | Allowed CORS origin for the frontend (example: `http://localhost:5174`, no trailing slash) |
| `server/.env` | `JWT_SECRET` | Secret key used to sign and verify JWT tokens |
| `server/.env` | `JWT_EXPIRES_IN` | Token expiration duration (example: `7d`) |
| `server/.env` | `SMTP_HOST` | Optional SMTP server host for Nodemailer |
| `server/.env` | `SMTP_PORT` | Optional SMTP port (example: `587`) |
| `server/.env` | `SMTP_USER` | Optional SMTP username |
| `server/.env` | `SMTP_PASS` | Optional SMTP password |
| `server/.env` | `MAIL_FROM` | Optional sender address for reminder emails |
| `server/.env` | `REMINDER_SCHEDULER` | Set to `"off"` to disable the 60-second email reminder loop |
| `client/.env` | `VITE_API_URL` | Base URL of the backend API (example: `http://localhost:5000/api`) |

> If SMTP variables are not configured, `mail.service.js` logs emails as a `DRY RUN` to the server console instead of failing.

### 3. Generate Prisma client & run migrations

```bash
npm --prefix server run prisma:generate
npm --prefix server run prisma:migrate
```

For inspecting tables locally:

```bash
npm --prefix server run prisma:studio
```

### 4. Run the server and client

In two terminals from the repo root:

```bash
npm run server:dev   # http://localhost:5000
npm run client:dev   # http://localhost:5174 (strictPort in client/vite.config.js)
```

### 5. Run tests & build

Make sure `TEST_DATABASE_URL` in `server/.env` points to a **separate migrated test database** (never production):

```bash
npm test                     # runs: npm --prefix server test
npm --prefix server test -- --runInBand
npm --prefix client run build
```

## API Overview

All routes except `GET /api/health`, `POST /api/auth/register`, and `POST /api/auth/login` require an `Authorization: Bearer <token>` JWT header.

| Area | Method | Path | Purpose |
| --- | --- | --- | --- |
| Health | `GET` | `/api/health` | Service health check (`{ status: "ok" }`) |
| Auth | `POST` | `/api/auth/register` | Create user, seed default categories, return JWT (rate-limited) |
| Auth | `POST` | `/api/auth/login` | Authenticate user and return JWT (rate-limited) |
| Auth | `GET` | `/api/auth/me` | Return current user profile and reminder settings |
| Auth | `PATCH` | `/api/auth/me` | Update name, IANA timezone, default reminder, or email toggle |
| Categories | `GET` | `/api/categories` | List user's categories |
| Categories | `POST` | `/api/categories` | Create a category (unique name per user) |
| Categories | `GET` | `/api/categories/:id` | Get one category |
| Categories | `PATCH` | `/api/categories/:id` | Update a category |
| Categories | `DELETE` | `/api/categories/:id` | Delete a category |
| Tasks | `GET` | `/api/tasks?from=&to=` | List tasks in a date range (triggers `ensureHorizon`) |
| Tasks | `POST` | `/api/tasks` | Create a task (returns task + `conflicts`) |
| Tasks | `PATCH` | `/api/tasks/:id` | Update a task or status (enforces past-day & start-time rules) |
| Tasks | `DELETE` | `/api/tasks/:id` | Delete a task (marks recurring occurrence `SKIPPED`) |
| Tasks | `POST` | `/api/tasks/:id/move` | Reschedule a task to a new date/time |
| Tasks | `GET` | `/api/tasks/check-conflict` | Preview overlapping tasks before saving |
| Tasks | `POST` | `/api/tasks/move-unfinished` | Move `PENDING` tasks from `fromDate` to `toDate` |
| Tasks | `POST` | `/api/tasks/copy-day` | Copy tasks from `fromDate` to `toDate` as `PENDING` |
| Recurrences | `GET` | `/api/recurrences` | List user's recurring series |
| Recurrences | `POST` | `/api/recurrences` | Create a series and generate upcoming tasks |
| Recurrences | `PATCH` | `/api/recurrences/:id` | Update today/future `PENDING` occurrences in a series |
| Recurrences | `DELETE` | `/api/recurrences/:id` | Remove future `PENDING` occurrences and end series yesterday |
| Planner | `GET` | `/api/planner/overview` | 7-day rolling summary, past unfinished tasks, next empty day |
| Planner | `GET` | `/api/planner/suggest-slots` | Suggest up to 10 free contiguous slots |
| Planner | `POST` | `/api/planner/repeat-day` | Copy a day's tasks onto multiple future dates |
| Planner | `POST` | `/api/planner/resolve-unfinished` | Move selected past pending tasks or mark `SKIPPED` |
| Summary | `GET` | `/api/summary/week` | Weekly totals, previous-week comparison, by-day & by-category stats |
| Reminders | `GET` | `/api/reminders/due` | Return due browser reminders for the current user |
| Reminders | `POST` | `/api/reminders/test-email` | Send a test email (or `DRY RUN` console log) |

## Maintenance Scripts

One-time utility scripts kept in `server/scripts/`:

- `server/scripts/find-duplicates.js` — read-only script that lists exact duplicate tasks (`userId`, `date`, `title`, `startTime`, `endTime`).
- `server/scripts/fix-future-done.js` — resets tasks marked `DONE` on future dates (in the owner's timezone) back to `PENDING`; dry-run by default, pass `--apply` to update.

## Deployment

- **Frontend:** Deployed on **Vercel** at [https://calendar-scheduler-bice.vercel.app](https://calendar-scheduler-bice.vercel.app). `client/vercel.json` rewrites all routes to `/index.html` for React Router SPA navigation.
- **Backend & Database:** `server/src/app.js` sets `app.set("trust proxy", 1)` for running behind a reverse proxy (comment references Render), and `server/prisma/schema.prisma` targets PostgreSQL (comment references Neon).

<!-- TODO: Add the confirmed backend hosting provider, live API base URL (without secrets), build/start commands, and production health-check path. -->
<!-- TODO: Add the confirmed production PostgreSQL provider and backup/migration notes (e.g., Neon branch setup). -->
<!-- TODO: Note whether SMTP email delivery is configured in production or running in DRY RUN mode. -->

## Roadmap

- Mobile push notifications beyond desktop browser notifications
- Exam countdown tracker linked to study categories
- Suggested study-plan generator based on target hours and deadlines
- Drag-and-drop task rescheduling and resizing on the calendar grid

## How This Was Built

I designed the features, scheduling and completion rules, and user flows, and built this project with an AI coding agent (Antigravity) helping with implementation. I reviewed the code, ran the test suite, and manually tested the application's behavior locally and after deployment.

## License

Licensed under the [MIT License](LICENSE) — © 2026 Anushka Yadav.
