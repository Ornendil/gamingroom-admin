# Gamingroom Admin Dashboard

This is the admin dashboard where your librarians will be assigning kids their gamingroom slots.

<img width="1916" height="919" alt="gamingroom-admin" src="https://github.com/user-attachments/assets/ba2d954e-c5d8-4c79-ba17-fcee33460124" />

## Dependencies

This app doesn't really make sense without first installing [gamingroom-API](https://github.com/Ornendil/gamingroom-API). The dashboard fetches tenant settings and session data from that API.

Afterwards, you'll probably also want to install [gamingroom-display](https://github.com/Ornendil/gamingroom-display)


## Install

1. Set your settings in `src/data.js`. You'll want to edit `aapningstider` and `computers`. I can't recall if setting `timeSlotSize`to anything but 15 works, but you can try.

2. I don't think there's anything more you have to edit, but I'm probably wrong.

3. Build the app. Instructions for this are below.

4. Put the contents of the `dist` folder in the `public` folder you created on your server when installing the [Gamingroom-API](https://github.com/Ornendil/gamingroom-API).

## Configuration

The frontend reads its API base URL from `VITE_API_BASE_URL`.

Create a local `.env.local` file when needed:

```dotenv
VITE_API_BASE_URL=http://localhost:8000
```

Optional local HTTPS for the Vite dev server can also live in `.env.local`:

```dotenv
DEV_HTTPS_KEY=./localhost+2-key.pem
DEV_HTTPS_CERT=./localhost+2.pem
```

If those certificate paths are missing, the dev server falls back to plain HTTP automatically.

## Scripts

In the project directory, you can run:

### `npm run dev`

Starts the Vite dev server on port `3000`.

### `npm run build`

Builds the app into the `dist/` folder.

### `npm run preview`

Serves the production build locally for a final check.

## Deployment

This app is built with a Vite base path of `/admin/`.

1. Run `npm run build`.
2. Deploy the contents of `dist/` where your API serves the admin frontend from `/admin/`.
3. Keep the static assets from `public/` alongside the built output so the manifest, icons, logos, and `robots.txt` are available.

## Polling regression checks

```sh
node --test tests/polling.test.mjs
```

Session polling waits for the previous request to finish, keeps a single timer
across tab visibility changes, pauses while editing, and stops on unmount.
Request failures leave the last successful data visible and allow later polls.

## Admin login and connection state

Authentication is checked on startup and every minute, including while editing.
Returning to a tab or reconnecting checks again (recent checks are reused to
avoid bursts). Both the access token and CSRF token are renewed together.
An expired refresh cookie takes the user back to login. A connection/polling
failure hides the calendar and blocks changes until access is rechecked and a
fresh session list has loaded. Requests time out after 15 seconds. A suspended
browser detects expiry when it resumes; it cannot check while suspended.

Known 401 and CSRF rejection responses can be repaired and retried once because
they precede mutations. Network errors and server errors on writes are never
automatically retried: the outcome may be uncertain. A failed new-session save
keeps its form open and shows an error. Check the calendar before submitting an
uncertain operation again. Other operation failures are shown above the calendar.
Logout removes the local calendar even when the server cannot confirm logout.

Separate PCs have independent cookies/storage; the API does not enforce a
single login per username. Edge password synchronization can autofill the same
username on both PCs. Use separate Edge profiles or disable password sync if
each desk must remember a different login. The login form uses standard
username/password autocomplete and the header shows the authenticated username.
Tabs in one browser profile share cookies: signing in as another user or logging
out takes other tabs back to login rather than allowing actions under a stale
identity. Routine same-user token refreshes do not log out other tabs.

Deploy the API refresh changes **before** this frontend: `/api/refresh/` must
return `accessToken`, `csrfToken` and `username`. Then run `npm run build` and
publish `dist/`. Run `node --test tests/*.test.mjs` for authentication and polling
regression tests.

Optional browser regression test (requires Playwright and its Chromium, plus a
running Vite server):

```sh
ADMIN_TEST_URL=http://127.0.0.1:3000/admin/ node tests/auth-browser.cjs
```

Set `CHROMIUM_PATH` to use an installed browser instead. All API calls are
intercepted by the test. It checks failed-save feedback, stale-calendar hiding
and background expiry in the rendered UI.

## Daily player limit badge

`maxDailySessions` from the tenant API defaults to 2 (positive integer). All
reservations for a matching library-number/name pair receive a top-right `2/2`
badge when the daily count reaches the limit; higher counts show e.g. `3/2`.
Counts use today's session list across every device, including finished sessions.
Names/numbers are compared ignoring case and surrounding whitespace, with Unicode
normalization. A blank library number groups by name; blank names are not grouped.
Counts update after saving, editing, deleting and polling. Deleted reservations
are not counted. This is a visual reminder, not API enforcement of a daily quota.
The API list currently caps admin results at 500; counts cover the returned list.

Run `node --test tests/dailySessions.test.mjs` for counting/configuration checks.
With Playwright installed and Vite running, the optional rendered UI check is
`ADMIN_TEST_URL=http://127.0.0.1:3000/admin/ node tests/daily-badge-browser.cjs`.
Set `CHROMIUM_PATH` to use an installed browser. API calls are mocked; it checks
corner placement, matching pairs, edits and tenant-specific limits.
