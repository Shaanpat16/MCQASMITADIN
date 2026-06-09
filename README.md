# Convention Q&A

A Next.js application for deploying one live convention question at a time,
collecting attendee and kiosk responses, viewing results, and exporting CSV
data.

## Prerequisites

- Node.js 20 or newer
- pnpm
- Optional: a Turso database for hosted development or production

## Local Development

1. Install dependencies:

   ```bash
   pnpm install
   ```

2. Create the environment file:

   ```bash
   cp .env.example .env
   ```

   The default configuration uses a local libSQL database:

   ```dotenv
   TURSO_DATABASE_URL="file:local.db"
   TURSO_AUTH_TOKEN=""
   ```

   Use `.env` rather than only `.env.local` so both Next.js and the Drizzle
   CLI can read the database configuration.

3. Apply the database migrations:

   ```bash
   pnpm db:migrate
   ```

   This creates `local.db`, all application tables, and the singleton
   `active_question_state` row.

4. Start the development server:

   ```bash
   pnpm dev
   ```

5. Open the application:
   - Home: [http://localhost:3000](http://localhost:3000)
   - Attendee view: [http://localhost:3000/question](http://localhost:3000/question)
   - Admin: [http://localhost:3000/admin](http://localhost:3000/admin)
   - Kiosk example: [http://localhost:3000/question?kiosk=main-hall-01](http://localhost:3000/question?kiosk=main-hall-01)

When `ADMIN_PASSWORD_HASH` is empty in development, the fallback admin
credentials are:

```text
Email: admin@example.com
Password: admin
```

Do not rely on the fallback password outside local development.

## Admin Credentials

Generate a bcrypt password hash:

```bash
pnpm admin:hash-password 'your-password'
```

The command prints a complete, ready-to-paste `.env` entry:

```dotenv
ADMIN_PASSWORD_HASH="\$2b\$12\$..."
```

Next.js automatically expands `$VARIABLE` references in `.env*` files.
Therefore every literal `$` in a bcrypt hash must be escaped as `\$`. The
password-hashing script applies this escaping automatically.

Use single quotes around the password in the command so characters such as
`$` are passed to the script literally instead of being expanded by your
shell.

Add the generated line, your admin email, and a strong session secret to
`.env`:

```dotenv
ADMIN_EMAIL="admin@example.com"
ADMIN_PASSWORD_HASH="\$2b\$12\$..."
ADMIN_SESSION_SECRET="replace-with-a-long-random-secret"
```

Restart the development server after changing environment variables.

## Question Polling

Automatic question polling is enabled by default in attendee and kiosk views.
Configure it in `.env`:

```dotenv
QUESTION_POLLING_ENABLED="true"
NEXT_PUBLIC_POLL_INTERVAL_MS="10000"
```

Set `QUESTION_POLLING_ENABLED="false"` to disable the recurring poll. Values
`false`, `0`, and `off` disable it. The current question still loads once, and
the manual **Check for new question** action remains available.

Restart the application after changing this setting. The polling interval is a
public browser setting, so set `NEXT_PUBLIC_POLL_INTERVAL_MS` before building
for production.

## Database Migrations

The Drizzle schema is defined in `db/schema.ts`. Generated migrations are
stored in `drizzle/`.

After changing the schema, generate a migration:

```bash
pnpm db:generate
```

Review the generated SQL, then apply it:

```bash
pnpm db:migrate
```

Other database commands:

```bash
# Open Drizzle Studio
pnpm db:studio

# Push the schema directly without generating a migration.
# Use only for rapid local prototyping.
pnpm db:push

# Idempotently create the active-question singleton row.
pnpm db:seed
```

Use generated migrations rather than `db:push` for shared, staging, and
production databases.

## Using Turso

Replace the local database settings in `.env`:

```dotenv
TURSO_DATABASE_URL="libsql://your-database.turso.io"
TURSO_AUTH_TOKEN="your-database-token"
```

Then apply migrations to that database:

```bash
pnpm db:migrate
```

Keep `TURSO_AUTH_TOKEN` server-side. Never expose it through a
`NEXT_PUBLIC_*` environment variable.

## Useful Commands

```bash
pnpm dev          # Start the development server
pnpm build        # Create a production build
pnpm start        # Run the production build
pnpm typecheck    # Run TypeScript checks
pnpm lint         # Run ESLint
pnpm format       # Format TypeScript files
```
