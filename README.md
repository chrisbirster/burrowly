# Burrowly 🦫

A daily woodland logic puzzle. Place one beaver in each row, column, and connected habitat, with no two beavers touching, including corners. The seeded generator rejects boards unless the solver finds exactly one answer.

## Stack

- Vite 8.4.5, SolidJS 2.0.6, `@solidjs/web` 2.0.6, and Solid Router 2.0.1.
- Express 5.3.0, Node.js 24, TypeScript, built-in `node:sqlite`.
- Passwordless email sign-in with Nodemailer SMTP, no SolidStart or password database.
- Tests: Node test runner and Playwright; GitHub Actions for main/dev.

## Run locally

Requires Node.js 24 or later and npm. The frontend and API are separate processes in development.

```sh
npm ci
cp .env.example .env
npm run dev
```

Open http://127.0.0.1:5173 (use the exact host in APP_ORIGIN). The API runs at port 3001; Vite proxies `/api` to it. The development console transport prints a one-time link to the API terminal instead of contacting any email recipient. Request a link from the login page, then open it in the same browser. Do not expose this development server publicly or use real account addresses when testing.

```sh
npm run build       # TypeScript check + production Vite bundle
npm test            # rules, generation, auth persistence and HTTP integration
npx playwright install chromium
npm run test:e2e    # real-browser game and auth UI with an isolated fake inbox
```

## Architecture

```
src/
  main.tsx          Solid Router 2 route tree and shared navigation
  pages/            Beaver Logic, login, confirmation, account
  lib/              API client and local puzzle progress
  styles.css
shared/puzzle.ts    pure seeded generator, exact solver, rules and hints
server/
  index.ts          Express startup
  app.ts            API routes, SPA fallback and HTTP defenses
  db.ts             SQLite-backed token/session store and rate limits
  config.ts         runtime validation
  mail.ts           SMTP transport and development console transport
tests/              unit, integration, isolated browser tests
.github/workflows/  CI
```

Routes: `/`, `/login`, `/auth/verify`, `/account`. Authentication endpoints: `POST /api/auth/request`, `POST /api/auth/verify`, `GET /api/auth/me`, `POST /api/auth/logout`, plus `GET /api/health`.

## Authentication design

A 32-byte random token expires after 15 minutes, is stored only as a SHA-256 hash, and is consumed atomically once. Links carry tokens in the URL fragment; visiting a link does not authenticate until the user confirms with a POST. A matching HTTP-only intent cookie is required in the same browser that requested the link; this defends against login CSRF, but means cross-browser/device sign-in is intentionally not supported. A new session uses a separate random opaque token, stored hashed in SQLite, in an HTTP-only, SameSite=Lax cookie (Secure and host-only in production). Mutations require the configured same origin, request limits are enforced in SQLite, account creation occurs only after email verification, and logout revokes the session on the server. Email-request responses are generic even if delivery fails or the email limit is reached.

Production configuration refuses HTTP origins and development mail transport. No actual credentials, mail, local database or environment files belong in the repository. Real SMTP delivery, operational monitoring, backups, abuse controls for distributed traffic, and independent security review are still required before a public launch.

## Deploying to burrowly.com

Build with `npm ci && npm run build`, provide a persistent writable database volume, and run `npm start` behind an HTTPS reverse proxy. Use a single origin for frontend/API, set `APP_ORIGIN=https://burrowly.com`, set `MAIL_MODE=smtp`, configure verified sender + SMTP secrets in deployment environment, and explicitly configure `TRUST_PROXY_HOPS` only if the proxy topology is known. Keep email-provider click tracking disabled for authentication links, and verify SPF, DKIM and DMARC. The Express server serves the Vite build with SPA deep links. Set the production bind address and port for your host.

Squarespace can remain the domain registrar; deploy the Node app elsewhere and configure DNS after confirming the host and current records. GitHub Pages alone cannot run Express or SQLite. No domain or DNS change is part of this code release.

## Current scope

4×4, 6×6, 8×8 daily/seeded practice puzzles, mark-empty mode, conflict feedback, hints, undo, keyboard navigation, timer, win tracking, streaks and local progress. Completed game marks are compatible with the prior standalone prototype. Account sign-in works independently from puzzle progress: cloud synchronization, subscriptions, billing and leaderboards are not implemented in v0.1.0. Daily puzzles reset using the player's local calendar; the timer tracks visible-tab time.

Public source repository; no open-source license has been selected yet.
