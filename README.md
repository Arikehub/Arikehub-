# Arikehub

Arikehub is a marketplace where buyers and sellers sign up, log in, and chat with
each other directly. It runs entirely on the Netlify platform.

## How it works

- **Authentication** — [Netlify Identity](https://docs.netlify.com/security/secure-access-to-sites/identity/).
  Visitors sign up as a **buyer** or a **seller** (the role is stored in their
  Identity profile) and log in with email and password.
- **Data** — [Netlify DB](https://docs.netlify.com/storage/netlify-db/) (managed
  Postgres) stores user profiles and chat messages. The schema lives in
  `db/schema.ts` and migrations in `netlify/database/migrations/`.
- **API** — [Netlify Functions](https://docs.netlify.com/functions/overview/) in
  `netlify/functions/` expose `/api/me`, `/api/users`, and `/api/messages`.
- **Frontend** — a Vite-built single-page app in `index.html` / `src/`.

## Develop locally

```bash
npm install
netlify dev --port 8889
```

> New signups require email confirmation unless **Autoconfirm** is turned on in
> **Project configuration → Identity** in the Netlify dashboard.
