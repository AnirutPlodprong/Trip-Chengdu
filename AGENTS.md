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
