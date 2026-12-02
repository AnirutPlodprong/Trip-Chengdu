# Project Guidelines: Chengdu Trip Planner (Next.js + Netlify Database)

## Tech Stack & Architecture
- **Framework**: Next.js 16 (App Router, TypeScript, React 19, Tailwind CSS).
- **Database**: Netlify Database (@netlify/database) powered by PostgreSQL.
- **Hosting**: Netlify (Site ID: `28630236-93b6-405f-aee1-1ae5f8fc56b5`, URL: `https://privatetrip-chengdu.netlify.app`).

## Database & Migration Rules
1. **Never execute ad-hoc DDL in production**: All schema changes must be authored as SQL files in `netlify/database/migrations/<timestamp>_<name>.sql`.
2. **Apply migrations**:
   - Local: `npx netlify-cli database migrations apply`
   - Production: Automatically applied or via Netlify deploy commands.
3. **Connection Handling**: Always use `tryGetDb()` / `requireDb()` in `src/lib/db.ts` to support graceful degradation to `localStorage` when `NETLIFY_DB_URL` is unavailable.

## Local Development Workflow
- To test with the local database, always use:
  ```bash
  npx netlify dev
  ```
  (Do not use bare `next dev` if testing backend database features, as it will lack the local Postgres proxy).

## Deployment & Verification Rules
1. Before deploying, always run:
   ```bash
   npm run lint
   npm run build
   ```
2. Deploy to production using:
   ```bash
   npx netlify deploy --prod
   ```

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
