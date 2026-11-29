# Postiz frontend

The Postiz web app, built with [TanStack Start](https://tanstack.com/start) (React, TanStack Router and Vite).

## Getting Started

From the repository root:

```bash
pnpm install
pnpm --filter ./apps/frontend run dev
```

Open [http://localhost:4200](http://localhost:4200). The app reads its configuration from the `.env` file at the root of the repository.

## Production

```bash
pnpm run build:frontend
pnpm --filter ./apps/frontend run start
```

See `AGENTS.md` for how the app is organised.
