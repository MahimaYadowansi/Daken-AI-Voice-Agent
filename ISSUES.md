# Known Issues Log

Bug reports found while running/building the automation, in plain language.
Add a new entry here every time a new issue is found, using the same format.

---

## ISSUE-001: Login route (`/login`) returns HTTP 404 status instead of 200

**Title:** `/login` (and other deep-linked routes) respond with HTTP 404, even though
the page content renders correctly in a real browser

**Environment:**
- Env: QA (points at live/production site — no separate QA environment exists yet)
- URL: `https://www.daken.in/login`
- Date found: 2026-12-01
- Found via: Playwright automated test (`LoginPage.goto()`), which logged
  `NETWORK HTTP 404 GET https://www.daken.in/login/` and a browser console error.
  Confirmed independently with `curl` (no browser/JS involved).

**Description:**
Automation flagged a 404 on the login URL. Manual testing in a real browser (including
incognito) shows the login page rendering correctly with no visible error. Investigating
the raw HTTP responses explains the mismatch — see RCA below.

**Steps to Reproduce:**
1. `curl -I https://www.daken.in/login` → redirects to `https://www.daken.in/login/`
2. `curl -I https://www.daken.in/login/` → inspect the status code
3. Compare with `curl -I https://www.daken.in/` (homepage) and with a path that
   definitely doesn't exist, e.g. `curl -I https://www.daken.in/does-not-exist-xyz/`

**Expected Result:**
`https://www.daken.in/login/` should return **HTTP 200 OK**, since it's a valid,
working page in the app.

**Actual Result:**
It returns **HTTP 404 Not Found** — and so does the homepage's own fallback behavior
check (`/does-not-exist-xyz/` also returns 404 with the *same* body). All three
(`/`, `/login/`, `/does-not-exist-xyz/`) return a body with the **same ETag and
Content-Length**, i.e. the exact same HTML file:
```
GET /                     -> 200 OK,  ETag "4852b0dd...", Content-Length 1189
GET /login/                -> 404,    ETag "4852b0dd...", Content-Length 1189 (same file!)
GET /does-not-exist-xyz/   -> 404,    ETag "4852b0dd...", Content-Length 1189 (same file!)
```

**RCA (Root Cause Analysis):**
This is a React/SPA (single-page app) hosted as a static site on Amazon S3, behind
CloudFront. Client-side routes like `/login` don't correspond to real files in the S3
bucket — only `index.html` does. The hosting is configured to fall back to
`index.html` for any unmatched path (this is required for SPA routing to work at
all), but that fallback is being served with an **HTTP 404 status code** instead of
**200 OK**.

In a real browser this is invisible: the browser downloads the `index.html` shell
regardless of status code, runs its JavaScript, and the client-side router renders
the correct page (login form) based on the URL. But to anything that checks the raw
HTTP status — `curl`, Playwright's network listener, search engine crawlers, uptime
monitors — the page looks like it doesn't exist.

This is **not** a missing/broken login page. It's a CDN/hosting configuration gap:
S3/CloudFront isn't mapping its error response (403/404) to a 200 status for the
SPA fallback document.

**Severity/Priority:** Medium — doesn't block real users in a browser, but affects
SEO (crawlers treat the page as non-existent), uptime/health-check monitoring, and
any automated tooling that checks HTTP status codes (including this test suite).

**Fix / Resolution:**
Needs the website/infra team to add a CloudFront **custom error response** rule:
map 403 and 404 responses to `/index.html` with an overridden response code of
**200**, so all client-side routes serve the SPA shell with the correct status.

Until fixed, Playwright's own navigation (`page.goto`) won't throw since the page
still renders — but any `expect(response.status())` or strict network-status
assertions on this URL should account for this known gap.
