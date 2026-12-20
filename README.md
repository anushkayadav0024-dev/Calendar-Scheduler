# calendar-scheduler

A Calendly-style scheduling app built step by step as a full-stack project.

## Tech Stack
- **Frontend:** React (Vite), Tailwind CSS, React Router, Axios, Luxon
- **Backend:** Node.js + Express
- **Database:** SQLite with Prisma ORM (local development)
- **Auth:** JWT + bcrypt *(next phase)*
- **Validation:** Zod
- **Email:** Nodemailer *(service stub planned)*
- **Testing:** Jest + Supertest *(config planned)*

> **Database Note:** This project uses **SQLite** locally (`file:./dev.db`) so it runs with zero external database setup. We may move to **PostgreSQL** at deployment. Because SQLite does not support Prisma enums, `Booking.status` is stored as a `String` (`"CONFIRMED"` or `"CANCELLED"`), and no Postgres-specific native types are used.

## Project Structure

```text
calendar-scheduler/
├── client/
│   ├── .env.example
│   └── src/
│       ├── api/
│       ├── components/
│       ├── hooks/
│       ├── pages/
│       └── utils/
├── server/
│   ├── .env.example
│   ├── prisma/
│   │   ├── migrations/       # Tracked in Git (includes migration_lock.toml)
│   │   ├── dev.db            # Ignored by Git (created locally by Prisma)
│   │   └── schema.prisma
│   └── src/
│       ├── controllers/
│       ├── middleware/
│       ├── routes/
│       ├── services/
│       ├── tests/
│       └── utils/
├── .gitignore
├── package.json
└── README.md
```

## Local Database Setup (SQLite + Prisma)

1. Copy the environment example files if you don't already have `.env` files:
   - `server/.env.example` → `server/.env` (contains `DATABASE_URL="file:./dev.db"`)
   - `client/.env.example` → `client/.env`
2. Install server dependencies:
   ```bash
   cd server
   npm install
   ```
3. Run the database migration (creates `server/prisma/dev.db` and all tables):
   ```bash
   npx prisma migrate dev --name init
   ```
4. Inspect the tables visually with Prisma Studio:
   ```bash
   npx prisma studio
   ```

## Switching to PostgreSQL Later (at Deployment)
When moving from SQLite to PostgreSQL:
1. Change `provider = "sqlite"` to `provider = "postgresql"` in `server/prisma/schema.prisma`.
2. Update `DATABASE_URL` in your production environment to your PostgreSQL connection string.
3. Because `prisma/migrations/migration_lock.toml` is locked to `sqlite`, replace the SQLite migration folder with a fresh PostgreSQL migration history before deploying.
4. Optionally convert `Booking.status` from `String` to a Prisma `enum BookingStatus` if desired.
