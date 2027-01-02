# Milewise UI/UX refresh

## Visual direction
- Unified the public landing page, authentication screens, and signed-in workspace around the existing Milewise teal brand.
- Replaced the login screen's independent blue palette with a restrained teal and warm-neutral palette.
- Softened workspace surfaces, borders, shadows, button radii, sidebar active states, and panel hierarchy.
- Added coordinated dark-theme tokens so the accent and neutral surfaces remain consistent when switching themes.
- Preserved the existing React components, Firebase authentication flow, data model, sync logic, and app routes.

## Files changed
- `src/views/AuthScreen.jsx` — authentication colors and branded panel accents.
- `src/App.css` — final shared theme tokens and app-wide visual refinements.

## Validation
- A production build could not be completed in this environment because dependency installation did not finish (`npm ci` timed out; offline installation reported a missing cached package). Run `npm ci` and `npm run build` locally to validate with the complete dependency tree.

## Environment file
The local `.env` file was intentionally not included in this archive. Keep your existing local environment file and use `.env.example` as the reference for required variable names. Do not commit real credentials.
