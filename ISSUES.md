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

---

## ISSUE-002: Login is rejected when the registered email is submitted with different letter casing

**Title:** Login fails for a valid account when its email is typed in a different
case (e.g. uppercase) than how it was registered

**Environment:**
- Env: QA (points at live/production site)
- URL: `https://www.daken.in/login/`
- Date found: 2026-12-02
- Found via: Playwright automated test (`LG-015`, `tests/auth/login.spec.ts`), using
  the seed account's own email uppercased with its correct password.

**Description:**
Logging in with the seed user's correct password but an uppercased version of their
registered email is rejected — the page stays on `/login/` instead of reaching the
dashboard. Email addresses are conventionally treated as case-insensitive (at least
on the local part) by most systems, so a user who registered as
`user@example.com` would reasonably expect `USER@example.com` to still work.

**Steps to Reproduce:**
1. Go to `https://www.daken.in/login/`.
2. Enter a registered account's email in uppercase (or mixed case) and its correct
   password.
3. Submit the form.

**Expected Result:**
Login succeeds and the user reaches the dashboard, since the email differs only in
letter case from the registered value.

**Actual Result:**
Login is rejected; the page remains on `/login/`.

**Severity/Priority:** Medium — doesn't block users who always type their email
consistently, but is a common real-world case (autocapitalized mobile keyboards,
copy-pasted email with different casing) and a deviation from conventional
case-insensitive email matching.

**Fix / Resolution:**
Needs the backend to normalize email casing (e.g. lowercase) before comparing
against the stored account on login, consistent with how most auth systems treat
email as case-insensitive.

---

## ISSUE-003(Check logic from your end): "Remember me" does not extend the session — refresh token lifetime is identical with or without it

**Title:** Checking "Remember me" at login has no effect on how long the session
lasts

**Environment:**
- Env: QA (points at live/production site)
- URL: `https://www.daken.in/login/`
- Date found: 2026-12-02
- Found via: Playwright automated test (`LG-016`, `tests/auth/login.spec.ts`), by
  reading the app's own `localStorage` token-expiry fields after logging in with and
  without "Remember me".

**Description:**
This app doesn't use cookies for its session at all — login stores a
`bb_access_token` / `bb_refresh_token` pair in `localStorage`, each with its own
`bb_access_expires_at` / `bb_refresh_expires_at` ISO-8601 expiry timestamp.
Comparing the refresh token's remaining lifetime (expiry minus the moment login
completed) between a "Remember me" login and a normal login shows **the same
duration in both cases.**

**Steps to Reproduce:**
1. Log in to `https://www.daken.in/login/` with "Remember me" **checked**. Note the
   value of `localStorage.getItem('bb_refresh_expires_at')` right after login.
2. In a separate session/context, log in with the same account **without** checking
   "Remember me". Note the same value.
3. Compare each value's distance from its own login time.

**Expected Result:**
The "Remember me" login's refresh token should be meaningfully longer-lived than
the normal login's (that's the entire point of the control).

**Actual Result:**
Both logins produced a refresh-token lifetime of ~604,799,xxx ms (~7 days) — the
same fixed TTL, with only single-digit-millisecond difference (measurement/
scheduling noise between the two sequential logins, not a real difference).
"Remember me" had no measurable effect on session length.

**Severity/Priority:** Medium — the feature is present in the UI (checkbox exists,
is clickable, login still succeeds) but does not deliver its stated behavior, which
could mislead users into thinking their session will persist longer than it
actually will.

**Fix / Resolution:**
Needs the backend to issue a longer-lived refresh token (and/or extend
`bb_refresh_expires_at`) specifically when the login request indicates "Remember
me", instead of always applying the same fixed ~7-day TTL.

---

## ISSUE-004(Implement after testing completed): No CAPTCHA appears after repeated invalid-credential login attempts

**Title:** Login form never shows a CAPTCHA, no matter how many times an invalid
email/password is submitted in a row

**Environment:**
- Env: QA (points at live/production site)
- URL: `https://www.daken.in/login/`
- Date found: 2026-12-02
- Found via: Manual testing — submitting wrong credentials repeatedly on the login
  form.

**Description:**
Submitting the wrong password (or a wrong email) over and over on the login form
never triggers a CAPTCHA challenge. This is a common anti-automation/anti-brute-force
control expected on a public login form once a few failed attempts have been made
from the same session.

**Steps to Reproduce:**
1. Go to `https://www.daken.in/login/`.
2. Submit an incorrect email/password combination.
3. Repeat step 2 several times in a row (e.g. 5+ attempts) without succeeding.

**Expected Result:**
After a small number of consecutive invalid attempts, the form should present a
CAPTCHA (or similar human-verification challenge) before accepting further login
attempts.

**Actual Result:**
No CAPTCHA appears at any point — the form keeps accepting repeated submissions
with only the usual "invalid credentials" error.

**Severity/Priority:** High — without a CAPTCHA (or another brute-force control),
the login form is more exposed to automated credential-stuffing / brute-force
attacks. (Related: ISSUE/TODO `LG-019` in `tests/auth/login.spec.ts` already checks
for an account lockout/rate-limit after repeated failures — that is a separate
control from a CAPTCHA and should be verified independently.)

**Fix / Resolution:**
Needs the frontend/backend to add a CAPTCHA (or equivalent challenge, e.g.
reCAPTCHA/hCaptcha) that activates after a small number of consecutive failed
login attempts, in addition to (not instead of) any account lockout/rate-limiting.

---

## ISSUE-005: Login with an unregistered email shows a generic "invalid email or password" error instead of telling the user they aren't registered

**Title:** Submitting an email that has no account at all produces the same
"invalid email or password" message as a wrong password — the user isn't told
they simply aren't registered

**Environment:**
- Env: QA (points at live/production site)
- URL: `https://www.daken.in/login/`
- Date found: 2026-12-02
- Found via: Manual testing — submitting an email address that was never
  registered, with any password.

**Description:**
When an email that doesn't exist in the system is submitted on the login form,
the app returns the same generic "invalid email or password" error used for a
wrong password on an existing account. The user has no way to tell whether they
mistyped their password or simply never registered that email, which is
confusing and makes self-service recovery harder (they may keep retrying
passwords for an account that doesn't exist, instead of being pointed to sign
up).

**Steps to Reproduce:**
1. Go to `https://www.daken.in/login/`.
2. Enter an email address that has never been registered, with any password.
3. Submit the form.

**Expected Result:**
The app should recognize that the email isn't registered and show a clear,
specific message (e.g. "This email is not registered" / "No account found with
this email"), rather than the generic invalid-credentials error.

**Actual Result:**
Shows the same generic "invalid email or password" message used for wrong
passwords on existing accounts — no indication that the email itself isn't
registered.

**Severity/Priority:** Medium — doesn't block any existing user, but is a poor
UX/error-messaging gap that can confuse new or mistyped-email users and
increase support/recovery friction.

**Note:** Showing whether an email is registered is itself a security
trade-off (it lets an attacker enumerate valid accounts), so this needs a
product/security decision on the exact wording — not necessarily "not
registered" verbatim — before implementing.

**Fix / Resolution:**
Needs the backend/frontend to distinguish "email not found" from "wrong
password" and surface a clearer, user-appropriate message for the
not-registered case, balanced against account-enumeration risk (see Note
above).
