# DevFlow

DevFlow is a developer workflow workspace built with Next.js, TypeScript, Tailwind CSS, and PostgreSQL via Prisma.

## Local development

Requirements: Node.js 22+, npm, and PostgreSQL. The test script uses Node's built-in TypeScript stripping support.

```bash
npm install
cp .env.example .env.local
```

If `.env.local` already exists, do not overwrite it; merge any missing values instead. The local development admin credentials and random session/encryption keys are already set in this workspace's ignored `.env.local` file.

Set `DATABASE_URL` in `.env.local` and export the same value in your terminal for Prisma CLI commands. Start PostgreSQL, then prepare the schema and run the app:

```bash
export DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/devflow?schema=public"
npm run db:generate
npm run db:push
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## GitHub OAuth setup

Create a GitHub OAuth App in GitHub Developer Settings. For local development, set its homepage URL to `http://localhost:3000` and its authorization callback URL to `http://localhost:3000/api/auth/github/callback`. Add the OAuth App client ID and secret to `.env.local`.

DevFlow requests only the `read:user` scope. Repository browsing is read-only and filters out private repositories. The OAuth access token is encrypted before it is stored in PostgreSQL and is never returned to the browser.

Generate local cryptographic secrets with:

```bash
openssl rand -hex 32
openssl rand -base64 32
```

Use the hex output for `SESSION_SECRET` and the base64 output for `TOKEN_ENCRYPTION_KEY`. Keep `.env.local` private. Rotating the encryption key requires re-encrypting stored GitHub tokens first.

## Local admin login

For a local demo without GitHub OAuth, set `LOCAL_ADMIN_NAME` and `LOCAL_ADMIN_PASSWORD` in `.env.local`. The local login route is disabled outside development and only accepts localhost requests. The supplied development values are `admin` and `admin123`; change the password if the development server will be accessible to anyone else. The user row is created on first sign-in, so PostgreSQL must be running and `DATABASE_URL` must be configured. `npm run dev` binds to `127.0.0.1`.

## Environment variables

- `DATABASE_URL` — PostgreSQL connection string.
- `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` — GitHub OAuth App credentials.
- `APP_URL` — application origin, such as `http://localhost:3000`.
- `SESSION_SECRET` — random secret of at least 32 characters for signed HTTP-only sessions.
- `TOKEN_ENCRYPTION_KEY` — base64-encoded 32-byte AES-GCM key for GitHub tokens at rest.
- `LOCAL_ADMIN_NAME` and `LOCAL_ADMIN_PASSWORD` — optional credentials for the localhost-only development login.
- `GEMINI_API_KEY` — server-only Gemini key. DevFlow uses Google's OpenAI-compatible endpoint and a default model when this is the only AI key configured; `GEMINI_MODEL` and `GEMINI_API_BASE_URL` can override those defaults.
- `AI_PROVIDER`, `AI_API_KEY`, `AI_API_BASE_URL`, and `AI_MODEL` — optional configuration for another OpenAI-compatible provider.

## Deploying to Vercel

Import the GitHub repository as a Next.js project and deploy from `main`. Configure these environment variables in Vercel for every environment where the app will run: `DATABASE_URL`, `APP_URL` (the canonical HTTPS origin), `SESSION_SECRET`, `TOKEN_ENCRYPTION_KEY`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, and either `GEMINI_API_KEY` or the `AI_PROVIDER`/`AI_API_KEY`/`AI_API_BASE_URL`/`AI_MODEL` settings for another OpenAI-compatible provider. Keep `LOCAL_ADMIN_NAME` and `LOCAL_ADMIN_PASSWORD` unset in production; local password sign-in is development-only. Set the GitHub OAuth callback URL to `{APP_URL}/api/auth/github/callback`.

Build with `npm run build`; Next.js will select its standard Vercel adapter. The Prisma schema is currently managed with `db push` and has no migration history yet, so make the target database connection available to Prisma in a trusted shell and run `npm run db:push` before the first deployment. Confirm the target database and schema change before applying it, and avoid putting a literal database credential in shell history. Production responses include browser security headers, with HSTS enabled when `NODE_ENV=production`.

After deployment, verify the HTTPS login redirect, repository listing, a repository analysis, and the history page. Do not put database credentials, OAuth secrets, AI keys, session secrets, or token-encryption keys in client-side variables or commit them to Git.

## Current scope

Phase 2 provides GitHub sign-in, a localhost-only manual demo login, account status, public repository synchronization, repository search, and repository detail pages. Phase 3 adds pull request listing and an evidence-based AI review. Phase 4 adds issue listing and AI-generated explanations with implementation steps, test ideas, edge cases, and explicitly labeled root-cause hypotheses. Phase 5 adds commit message generation from pasted diffs or selected GitHub commits. Messages are editable and copyable; DevFlow never creates commits or pushes changes. Phase 6 adds date-ranged developer reports from retrieved public GitHub events, with source activity separated from AI summaries and saved to report and analysis history. GitHub event history is limited to the available public event feed (up to 300 events and 90 days). Phase 7 adds authenticated analysis history with type/repository filters, per-record ownership checks, browser security headers, tests for structured output and secret ignore rules, and deployment guidance. The AI provider is modular and currently supports Gemini through Google's OpenAI-compatible endpoint plus arbitrary OpenAI-compatible endpoints. Private repository access is not enabled yet. The repository list is capped at 500 entries per sync, PR review context is bounded to 100 files and 60,000 diff characters, and commit message context is bounded to 50,000 characters.

## Checks

```bash
npm run lint
npx tsc --noEmit
npm test
npx next build --webpack
```
