# LensOS

Lens pricing calculator that optical stores set up themselves and embed on their own websites.
Next.js, TypeScript, Tailwind CSS, Prisma and PostgreSQL.

## Run it

1. `npm install`
2. Copy `.env.example` to `.env.local` and set `DATABASE_URL` (plus `DATABASE_URL_UNPOOLED` on Neon).
3. `npm run db:setup` creates the tables and demo stores. It prints the demo password once.
4. `npm run dev`, then open http://localhost:3000/register

If sign-up fails, open http://localhost:3000/api/health. It says whether the database is missing,
unreachable or has no tables yet. In Windows PowerShell, use `npm.cmd` if `npm` is blocked.

## Tests

`npm run typecheck`, `test:pricing`, `test:widget` and `test:phase2` need no database.
`npm run test:db` checks accounts and store separation against a running app. It creates accounts,
so point the app at a throwaway database.

## Where things are

- `src/core/` pricing engine, rate sheet and packages. `reference/` holds the original page; tests compare against it.
- `src/app/api/` and `src/lib/server/` accounts, stores and permissions.
- `src/app/dashboard/` store dashboard. `src/app/embed/` and `public/widget.js` the embeddable widget.
- `docs/DEPLOYMENT.md` setup and deployment. `docs/INSTALL.md` widget installation for stores.
