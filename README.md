# Milewise — Vehicle, Fuel & Mileage Tracker

Milewise is a React + Vite application with a public, responsive marketing landing page and a private vehicle workspace for tracking vehicles, fuel fills, mileage, maintenance, running costs, ledger entries, reminders and backups. Firebase Authentication provides accounts, Realtime Database stores each user's Milewise data, and Firebase Storage optionally stores service invoice attachments.

## Requirements

- Node.js 20 or newer
- npm
- A Firebase project with Email/Password Authentication and Realtime Database enabled
- Firebase Storage is optional and is used only for service invoice attachments

## Local setup

```bash
npm ci
cp .env.example .env
npm run dev
```

On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`. Fill `.env` with the Firebase Web App configuration. The values prefixed with `VITE_` are bundled into the browser application and are public client configuration, not server secrets. Never put Firebase Admin SDK credentials, service-account private keys or other privileged secrets in a `VITE_` variable.

## Firebase setup and rules

1. Create a Firebase project and register a Web application.
2. Enable **Authentication → Email/Password**.
3. Create a **Realtime Database** instance and set `VITE_FIREBASE_DATABASE_URL` to its exact URL.
4. Add the seven values from `.env.example` to the local `.env` file.
5. Publish `database.rules.json` in Realtime Database Rules.
6. If invoice attachments are needed, enable Firebase Storage and publish `storage.rules` in Storage Rules.
7. Add the same `VITE_FIREBASE_*` values as GitHub Actions repository secrets before deploying with GitHub Pages.

Database rules restrict reads and writes to the signed-in, email-verified user's own Roadlog node. Per-collection record ceilings and exact revision increments are enforced server-side. Storage rules restrict invoice files to the authenticated user's own service-record path, a maximum of 10 MB, and PDF/JPEG/PNG/GIF/WebP content types.

The browser checks invoice file signatures before upload as a usability safeguard. Firebase Storage rules validate the declared content type and size; they cannot independently inspect the actual bytes of an uploaded file. For higher-assurance file scanning, use a trusted backend or Cloud Function to inspect uploads.

## Run and build

```bash
npm run dev
npm run build
npm run preview
```

The GitHub Actions workflow uses `npm ci` so CI installs exactly the versions recorded in `package-lock.json`. The Vite production base path currently targets the `fuel-mileage-tracker` GitHub repository name; update `vite.config.js` if your repository has a different name or uses a custom domain.

## Public landing page

Unauthenticated visitors see a full product landing page before the account screen. It includes a hero section, feature overview, Why Milewise section, editorial photography, a three-step walkthrough, privacy/sync highlights, FAQs and clear sign-up/sign-in actions. The landing page is responsive and includes a collapsible mobile navigation and accessible FAQ controls.

The photography is loaded from fixed Unsplash image URLs at runtime (not downloaded into the repository). An internet connection is required for those photos; the app content and controls remain usable if an image host is unavailable. See the [Unsplash License](https://unsplash.com/license).

## Features

- Multiple vehicle profiles with independent fuel, service and ledger records
- Starting odometer baseline captured during vehicle registration
- Fuel fill-up records with automatic litres calculation
- Tank-to-tank mileage calculation, including partial fills between full-tank readings
- Optional manual ending odometer calculation
- Service history with optional invoice attachments
- Income and expense ledger, recurring transactions and monthly budgets
- Service, insurance, PUC, date-based and odometer-based reminders
- Dashboard summaries, mileage trends, cost analysis and CSV exports
- Soft delete, Trash, restore and permanent deletion
- Complete JSON backup and validated restore
- Light/dark themes and responsive navigation

## Mileage calculation

For the tank-to-tank method, mark the first full-tank entry as the baseline. Record every subsequent fill, including partial fills, then mark the next full tank. Milewise calculates:

`Mileage (km/L) = (closing full-tank odometer − baseline full-tank odometer) ÷ total litres added after the baseline through the closing fill`

The first full-tank entry is a baseline and has no mileage result. An optional manual ending reading calculates one entry as `(ending reading − fill-up reading) ÷ litres in that entry`. Avoid mixing manual end readings and tank-to-tank intervals for the same period because a manual reading intentionally closes the prior interval.

The dashboard distinguishes tracked distance from completed mileage intervals. Average mileage uses only completed, valid intervals. Running cost per kilometre uses total recorded fuel and maintenance spend divided by tracked distance, so the figure is an overall tracked-period estimate rather than a verified tank-to-tank cost metric.

## Data protection and synchronization

- Milewise keeps a per-account browser cache so records remain viewable when the database is unavailable.
- A failed initial cloud read does **not** enable cloud writes. This prevents an empty or stale offline cache from replacing cloud data before a successful read.
- Cloud writes use a serialized latest-snapshot queue, monotonically increasing revisions and per-write client IDs. The local cache persists its dirty flag and base revision. If another browser/device advances the cloud revision while local edits are pending, Milewise offers **Keep local edits** or **Keep cloud copy** rather than silently discarding either version.
- Revision checks prevent silent stale-client overwrites; they do not perform field-level automatic merging. Export backups regularly when editing from multiple devices.
- Soft-deleting a service record preserves its attachment. Permanent deletion and Empty Trash attempt to delete associated Storage objects. Failed attachment cleanup is logged and does not block record deletion.
- JSON restore validates the original structure, record IDs, duplicate IDs, vehicle references, numeric values and file size before replacing the current dataset. Import replaces the account dataset; download a backup first.
- CSV exports escape spreadsheet formula prefixes to reduce formula-injection risk.

## Backups

Open **Settings → Backup & restore** to download a full JSON backup, including Trash, or restore a previously exported Milewise backup. The import size limit is 10 MB. Keep copies outside the browser and Firebase account as well.

## Architecture

```text
src/
├── controllers/
│   └── useAuthController.js
├── hooks/
│   └── useRoadlogSync.js
├── models/
│   ├── roadlogModel.js
│   ├── recurringDates.js
│   └── validation.js
├── services/
│   ├── roadlogRepository.js
│   ├── syncQueue.js
│   ├── accountService.js
│   ├── attachmentCleanup.js
│   └── notificationService.js
├── views/
│   ├── AuthScreen.jsx
│   ├── VerifyEmailScreen.jsx
│   ├── FirebaseSetupScreen.jsx
│   ├── components.jsx
│   └── LandingPage.jsx
├── App.jsx
├── firebase.js
└── main.jsx

functions/
└── index.js
```

The existing state-driven workspace navigation is retained to avoid changing routes or bookmarks. Authentication, setup and landing screens are lazy-loaded; sync, recurring dates, backup validation, notification and account lifecycle logic are extracted into focused modules. The signed-in workspace still has a large composition component and can be split into feature-specific page components in a future refactor without changing the persisted data model.

## Data migration

The application retains existing vehicle, fuel, service, transaction, reminder and settings fields when normalizing older records. Older backups without a `reminders` array are accepted and migrated with an empty reminders list. Existing records are not automatically deleted as part of normal data normalization.
## Dashboard experience

The signed-in workspace includes a responsive dashboard with grouped sidebar navigation, active-vehicle context, quick fuel and maintenance actions, running-cost metrics, mileage charts, and prediction summaries. The dashboard hero uses a remotely hosted Unsplash photograph; an internet connection is required to load that image.
"# milewise" 


## Security hardening and deployment

- Realtime Database access is limited to `users/{uid}/roadlog`; parent user nodes are not writable. Rules require a verified email and a revision that advances by exactly one. `numChildren()` **is supported** by Realtime Database Rules; it is retained for server-enforced per-collection record-count limits. Empty collections are optional because RTDB omits empty nodes.
- Firebase App Check is initialized when `VITE_FIREBASE_APP_CHECK_SITE_KEY` is configured. Create a reCAPTCHA v3 site key, set it locally and as a GitHub Actions secret, then enable/enforce App Check for Realtime Database, Storage and Authentication in Firebase Console. Client initialization alone does not enforce App Check.
- New registrations send an email verification message. Database and Storage rules also require `auth.token.email_verified == true`.
- Backup imports validate top-level and record fields, required names/dates, value types, lengths, IDs, references and numeric ranges. Attachment URLs and paths are stripped unless the attachment path belongs to the signed-in user's Storage folder.
- Account deletion reauthenticates with the password and calls the `deleteMyAccount` callable Cloud Function. The Admin SDK removes the user's invoice attachment tree, Realtime Database node and Firebase Auth user; the browser is not granted permission to delete the parent `/users/{uid}` node. Sign-out warns before discarding unsynced cached edits.
- A restrictive CSP is provided in `index.html`. GitHub Pages does not support custom response headers on the default static hosting path; for stronger CSP deployment, use a hosting platform or CDN that can set HTTP response headers. Review the policy if adding new external assets.
- RTDB rules enforce record-count ceilings. For stronger per-account storage byte quotas, rate limits and abuse controls, add a trusted Cloud Function / backend that validates upload metadata and account usage; never trust client-reported usage. Firebase Storage Rules can enforce per-file size and path ownership but do not provide a reliable aggregate per-user byte quota.

## Tests

`npm test` runs local model, validation, recurring-date and write-queue tests. The GitHub Pages workflow additionally installs Firebase Emulator tooling and runs `npm run test:ci`, which starts the Realtime Database emulator and verifies owner isolation, verified-email access and revision rules before building and deploying.

### Deploying account deletion

The account deletion action requires deploying the included Cloud Function:

```bash
cd functions
npm install
cd ..
firebase deploy --only functions:deleteMyAccount
```

Deploy the function to the same Firebase project used by the web app. The function enforces App Check, so configure the reCAPTCHA v3 site key and enable App Check enforcement before relying on this action.

## Smart vehicle-care planner

The Overview now includes a service planner derived from the latest maintenance record's `nextServiceOdometer`. It displays the target reading, current odometer, remaining distance and a progress indicator. The service alert is surfaced 500 km before the target and changes to overdue at/after the target. The Reminders page uses the latest fuel, maintenance and daily-ride odometer readings when evaluating the service threshold.

The Overview checklist also highlights missing insurance/PUC expiry dates and an intentionally open fuel cycle. A fuel cycle without an end reading is treated as pending until the next refill is entered; mileage is not fabricated before that reading exists. The checklist links directly to the relevant vehicle, fuel, report or reminder workflow.

For the service planner to work, enter `Next service odometer` when saving a maintenance record. For example, if the target is 72,000 km, Milewise displays the 71,500 km early-alert threshold.
