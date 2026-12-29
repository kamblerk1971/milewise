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

Database rules restrict reads and writes to the authenticated user's own UID. The Milewise root also has collection-size checks and requires revision metadata. Storage rules restrict invoice files to the authenticated user's own service-record path, a maximum of 10 MB, and PDF/JPEG/PNG/GIF/WebP content types.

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
- Cloud writes use a transaction with a revision check. If another browser/device has changed the dataset since the current client last read it, Milewise blocks the stale write and shows **Conflict · reload required**. Use **Reload cloud copy** to discard the local unsynced state and load the latest cloud version.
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
│   └── useAuthController.js   # Firebase auth session lifecycle
├── models/
│   ├── roadlogModel.js        # Domain data, normalization and mileage calculations
│   └── validation.js          # Backup, CSV and invoice-file validation helpers
├── services/
│   └── roadlogRepository.js   # Revision-guarded Firebase Realtime Database access
├── views/
│   ├── components.jsx         # Reusable forms, charts and UI components
│   ├── LandingPage.jsx        # Public marketing page and onboarding entry point
│   └── LandingPage.css        # Responsive landing page design
├── App.jsx                    # Application composition and page workflows
├── App.css                    # Application styles and auth shell
├── firebase.js                # Firebase client initialization
└── main.jsx                   # React entry point
```

`App.jsx` remains the top-level application composition layer. Domain and validation logic are separated into model modules, and cloud persistence is isolated in the repository service. Further feature-level extraction can be done incrementally without changing the stored data format.

## Data migration

The application retains existing vehicle, fuel, service, transaction, reminder and settings fields when normalizing older records. Older backups without a `reminders` array are accepted and migrated with an empty reminders list. Existing records are not automatically deleted as part of normal data normalization.
## Dashboard experience

The signed-in workspace includes a responsive dashboard with grouped sidebar navigation, active-vehicle context, quick fuel and maintenance actions, running-cost metrics, mileage charts, and prediction summaries. The dashboard hero uses a remotely hosted Unsplash photograph; an internet connection is required to load that image.
"# milewise" 
