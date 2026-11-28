# Raden Mahesa — Personal Portfolio + Mahesa CMS

A premium, responsive Next.js portfolio for Raden Mahesa, positioned as a **Digital Visionary & Product Builder** across technology, entrepreneurship, and innovation. The project now includes a private CMS with authenticated content editing and a draft → preview → publish workflow.

## Stack

- Next.js 15 App Router, React 19, TypeScript
- Custom responsive CSS (dark/light theme and reduced-motion support)
- Neon PostgreSQL + Prisma ORM
- Admin authentication: scrypt password hashes, HMAC-signed HttpOnly cookie sessions
- Optional Cloudinary direct image uploads using short-lived server-generated signatures

## CMS features

Visit `/admin` after setting up the database and admin account.

- Private admin login; no public registration route.
- Dashboard overview.
- Edit personal profile, education, contact links, and philosophy.
- Create, edit, delete, and publish projects.
- Create, edit, delete, and publish business ventures.
- Manage skill groups and experience timeline entries.
- Edit hero, about, future, contact, and SEO copy.
- Manage a media library using Cloudinary uploads or external image URLs.
- Save changes as a draft, preview the draft, and publish it to the public site.
- Public visitors only receive the published content. Unpublished items are hidden until published.

Media library note: Cloudinary upload is enabled only when the three Cloudinary environment variables are configured. Removing an image from the CMS removes its content reference; it does not delete the hosted Cloudinary asset.

## Local setup

Requirements: Node.js 20.9+ and a PostgreSQL database (Neon is supported).

1. Create a local environment file:

   ```bash
   cp .env.example .env
   ```

   On Windows PowerShell:

   ```powershell
   Copy-Item .env.example .env
   ```

2. Set the following values in `.env`:

   - `DATABASE_URL`: Neon/PostgreSQL connection string. Use the pooled connection string for the app and ensure it includes SSL settings such as `sslmode=require`.
   - `AUTH_SECRET`: a random secret with at least 32 characters. Generate one with `openssl rand -base64 48`.
   - `ADMIN_EMAIL` and `ADMIN_PASSWORD`: initial administrator credentials. Passwords must be at least 12 characters.
   - Optional Cloudinary values: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`.

3. Install dependencies and generate Prisma Client:

   ```bash
   npm install
   npm run db:generate
   ```

4. Apply the database migration:

   ```bash
   npm run db:migrate
   ```

5. Create the first administrator and seed the initial portfolio content (the content is only seeded if the CMS record does not already exist):

   ```bash
   npm run admin:create
   ```

   The script can also be used again to reset the password for the same `ADMIN_EMAIL`.

6. Start the development server:

   ```bash
   npm run dev
   ```

   Public website: http://localhost:3000  
   Admin CMS: http://localhost:3000/admin

## Production deployment (Vercel)

Configure `DATABASE_URL` and `AUTH_SECRET` in the Vercel project environment. Add the Cloudinary variables to enable image uploads. Use the production Neon database, then apply migrations before the first deployment:

```bash
npm run db:migrate
```

Generate Prisma Client explicitly after installing dependencies and configuring the environment. Build with:

```bash
npm run typecheck
npm run build
```

Create the administrator against the production database from a trusted terminal with `DATABASE_URL`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` set. Do not put the admin password in source control or expose it as a `NEXT_PUBLIC_` variable. After the first admin is created, remove `ADMIN_PASSWORD` from the deployment environment if it is no longer needed.

## Useful scripts

```bash
npm run dev            # Development server
npm run typecheck      # TypeScript type check
npm run build          # Production build
npm start              # Serve production build
npm run db:generate    # Generate Prisma Client
npm run db:migrate     # Apply deployed migrations
npm run db:migrate:dev # Create/apply migrations during local development
npm run admin:create   # Create the first admin or reset that email's password
```

## Security notes

- Passwords are stored as scrypt hashes; plaintext passwords are never stored.
- Admin sessions are signed, HttpOnly, SameSite=Strict cookies with an eight-hour expiry. Password resets invalidate previously issued sessions for that admin account.
- Admin writes require a valid session and same-origin request.
- Login attempts are rate-limited per server process/IP. For deployments with multiple server instances, add a shared rate-limit store (for example Redis) before exposing the CMS broadly.
- There is no public registration or password-reset endpoint. Use the trusted `admin:create` script to provision or reset an admin account.
- Use HTTPS in production and keep all secrets server-side.

## Content behavior

The public site reads from the published CMS document. The admin editor changes the draft document. `/preview` requires an authenticated administrator and renders the draft, including content marked Draft. Publishing copies the draft to the published document in one database update.

If `DATABASE_URL` is not configured, the public page serves the bundled starter content, but the CMS cannot authenticate, save, or publish content.
