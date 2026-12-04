# SOC Dashboard (frontend-only)

React + TypeScript + Vite + Zustand (persisted to LocalStorage) + jsPDF. No backend, no database, no sample data: every panel starts empty and shows only what you enter, import (CSV/JSON) or fetch from an IP provider you configure.

## Run in VS Code
1. Install Node.js 18+ and open this folder in VS Code (File > Open Folder).
2. Terminal > New Terminal, then `npm install`.
3. Copy `.env.example` to `.env.local` and set `VITE_ADMIN_EMAIL` and `VITE_ADMIN_PASSWORD` (your own values; they are never shown in the UI).
4. `npm run dev` and open the printed URL (http://localhost:5173). Restart after editing `.env.local`.
5. `npm run typecheck` runs strict TypeScript; `npm run build` makes a production build.

## Authentication warning
Auth is browser-only. Users are stored in LocalStorage with salted SHA-256 hashes; the admin credentials from `.env.local` are compiled into the JS bundle and readable by anyone with the bundle. Anyone can edit LocalStorage. This is NOT production-secure; use a real server-side identity provider for real deployments.

## Importing
Alerts CSV/JSON columns: `title`, `severity` (critical|high|medium|low) required; `description`, `category`, `status`, `createdAt` optional.
Logs: `message` required; `time`, `source`. Connections: `src`, `dst` required; `port`, `protocol`.
Imported records are tagged "imported" and are unverified user data, not live intelligence.

## IP Lookup
Settings > IP provider: URL template containing `{ip}` (e.g. your provider's endpoint), optional API key and header name. Responses are shown raw, labelled as provider output. Without configuration the page shows "unavailable". Your browser must be allowed to call the provider (CORS); keys are stored in LocalStorage.

## Reports
CSV/JSON download. PDF is generated in-browser with jsPDF (downloads `security-report.pdf`).

## CORS note
A frontend-only app cannot bypass CORS. If your IP provider blocks browser requests, lookups fail with a network error; choose a provider that allows browser calls.
