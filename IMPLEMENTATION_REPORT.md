# Milewise implementation report

## Delivered

### Phase 1 — Sync and data integrity
- RTDB write permission is scoped to `users/{uid}/roadlog`; parent user nodes are not writable.
- Existing RTDB records without `_meta.revision` can migrate on the next successful save.
- Each transaction increments revision exactly once and includes a unique client write ID.
- Sync logic moved to `src/hooks/useRoadlogSync.js`.
- `src/services/syncQueue.js` serializes cloud writes and retains the latest pending snapshot.
- Cache envelopes persist `{ data, dirty, baseRevision, clientId }`.
- Legacy plain JSON cache is treated as dirty during migration so it is not silently overwritten.
- Conflicts are revision-based; echoes are identified by client write ID.
- Conflict UI offers **Keep local edits** and **Keep cloud copy**.

**Rules correction:** Realtime Database Security Rules do support `numChildren()`. It is retained for server-enforced record-count limits. Empty collections are not required because empty RTDB nodes are omitted.

### Phase 2 — Security
- Strict backup validation covers allowed top-level and record fields, required names/dates, IDs, references, types, lengths and numeric values.
- Imported attachment paths must belong to `users/{signed-in uid}/roadlog/`; foreign paths and URLs are stripped. URLs are additionally restricted to Firebase Storage download URLs for that path.
- Sign-out warns before clearing an unsynced local cache.
- Email verification is required in the UI and RTDB/Storage rules.
- Firebase App Check initializes when `VITE_FIREBASE_APP_CHECK_SITE_KEY` is supplied.
- CSP meta policy added to `index.html`.
- Account deletion reauthenticates the user and calls the included Admin SDK Cloud Function `deleteMyAccount`, which deletes invoice objects, the user's RTDB node and Auth account.
- RTDB rules enforce per-collection record ceilings. Aggregate Storage byte quotas require a trusted server-side quota service; this limitation is documented.

### Phase 3 — Bugs
- Browser notifications are wrapped in a safe service with exception handling.
- Root error boundary added.
- Service invoice uploads have a synchronous duplicate-submit guard and disabled submit state.
- Monthly and yearly recurring dates clamp month ends and leap years while retaining the original recurrence anchor day. Due-today remains due today.
- Attachment cleanup paths are persisted per user and retried after successful cloud sync.
- Fuel efficiency and quantities support L, kg (CNG) and kWh (electric), including EV battery capacity and range calculations.

### Phase 4 — Maintainability and tests
- Extracted auth, email verification and Firebase setup screens into lazy-loaded page modules.
- Extracted sync orchestration into a hook and recurring, notification, backup, account and cleanup logic into focused modules.
- Added local tests for backup validation, CNG/EV mileage, recurring dates and serialized writes.
- Added RTDB and Storage Firebase Emulator rule tests.
- GitHub Pages deployment workflow installs emulator tooling and runs tests before production build/deploy.

## Verification

- `node --test`: **14 passed, 0 failed, 1 skipped**. The skipped test is the Firebase Emulator suite; it requires emulator tooling and an emulator process.
- JavaScript/JSX/MJS source syntax parse: passed.
- JSON configuration parse: passed.
- Vite production build: **not verified**. Dependency installation timed out in this environment, leaving an incomplete `node_modules`; `vite build` could not run.
- Firebase Emulator tests: **not run locally**. The deployment workflow installs the required tooling and runs them.

## Remaining deliberate limitations

- The signed-in workspace remains a large state-driven `RoadlogApp` composition component. It was not converted to React Router or split into every feature page because that would introduce a larger navigation/state migration and risk changing existing workflows. Auth/setup/landing pages and the sync hook are separated and lazy-loaded.
- Unused CSS was not mass-deleted. Dynamic class names and conditional screens make static unused-class detection unsafe; removing styles without browser-level visual regression testing could break existing UI.
- App Check enforcement, Cloud Function deployment and Firebase rules publication require Firebase Console / CLI setup in the target project. The ZIP contains the code and instructions but does not deploy to your Firebase project.

## Destructive action confirmation UX update

- Replaced browser-native confirmation prompts with a consistent accessible in-app confirmation dialog.
- Added confirmations for sign-out, moving records/vehicles to Trash, archiving/unarchiving vehicles, permanent record deletion, emptying Trash, backup replacement, and removing custom categories.
- Account deletion uses two explicit confirmation steps: an initial warning, then typing `DELETE` and entering the account password before the deletion request.
- Cancel/close leaves data unchanged. Destructive action handlers run only after confirmation.
