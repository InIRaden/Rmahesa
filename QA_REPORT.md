# QA Report — Raden Mahesa Portfolio + Mahesa CMS

## Current status

The CMS implementation and source-level checks are complete. The project is **not yet deployable until the owner configures a PostgreSQL database, auth secret, and first administrator account**. A full Next.js build and database integration test could not be completed in this environment because package installation could not reach the npm registry (`EAI_AGAIN registry.npmjs.org`, followed by an install timeout).

## Implemented

- Protected `/admin` dashboard and `/admin/login`.
- No public registration endpoint.
- scrypt password hashing; HMAC-signed HttpOnly, SameSite=Strict session cookie with eight-hour expiry.
- Same-origin validation for admin write endpoints.
- Per-process login attempt throttling.
- Neon/PostgreSQL Prisma schema and initial SQL migration.
- Initial administrator/content seed script.
- Draft content and published content stored separately.
- `/preview` protected by admin session; preview includes draft-only entries.
- Public homepage reads only published content and falls back to bundled initial content if the database is not configured or temporarily unavailable.
- Profile and academic data editor.
- Projects CRUD, categories, stack, image URL, and publish/draft status.
- Business ventures CRUD, focus tags, image URL, and publish/draft status.
- Skills group and experience timeline editors.
- Hero, About, Future, Contact, and SEO text editors.
- Media library with external image URLs and optional Cloudinary signed direct uploads.
- Cloudinary API secret remains server-side; upload size and image MIME type are checked by the CMS client.
- Dynamic metadata from published SEO content.
- Responsive CMS styles for desktop and mobile.

## Checks completed

| Check | Result |
|---|---|
| TypeScript/TSX syntax transpilation | PASS — 19 files, 0 syntax diagnostics |
| Security helper: password hashing and correct-password verification | PASS (runtime) |
| Security helper: wrong-password rejection | PASS (runtime) |
| Security helper: session sign and verify | PASS (runtime) |
| Security helper: tampered-token rejection | PASS (runtime) |
| Security helper: same-origin accepted / cross-origin rejected | PASS (runtime) |
| JSON package manifest parsing | PASS |
| CSS brace balance | PASS — 505 opening and 505 closing braces |
| CMS route/schema/config file presence | PASS — all 13 required files present |
| `tsc` consistency pass with temporary framework stubs | PASS — supplementary only; not a substitute for installed Next/React/Prisma type definitions |
| Required admin, API, preview, Prisma, migration, and environment files | PASS |
| `npm install` | BLOCKED — registry DNS/network timeout |

## Not yet verified

- `npm run typecheck` against installed Next.js, React, and generated Prisma types.
- `npm run build` / Next.js production build.
- Prisma schema validation and migration against an actual PostgreSQL/Neon database.
- Admin login, draft save, preview, publish, and public-read integration against a live database.
- Cloudinary upload against the user's Cloudinary account.
- Browser-level responsive/interactions QA for the new CMS pages.

These require dependencies and environment variables that were not available in this workspace. The source code has been syntax-transpiled, but that is not a substitute for a real TypeScript typecheck or production build.

## Required owner setup before use

1. Copy `.env.example` to `.env` and set `DATABASE_URL` and a random `AUTH_SECRET`.
2. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` (at least 12 characters).
3. Run `npm install`, `npm run db:generate`, and `npm run db:migrate`.
4. Run `npm run admin:create` to provision the admin account and seed initial portfolio data.
5. Run `npm run typecheck` and `npm run build`.
6. Start with `npm run dev`, then sign in at `/admin`.
7. Optionally configure Cloudinary environment variables to enable direct image uploads.
