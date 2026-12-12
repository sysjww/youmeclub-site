# YouMeClub account service

This service adds email-confirmed accounts, sign-in, profile editing, password recovery,
logout, account deletion, and retention cleanup on the existing YouMeClub domain.
It uses only Cloudflare Workers, D1 and Cloudflare Email Service. Card payments stay disabled.
No phone balance, paid entitlement, agent memory, or dedicated telephone number is granted by this API.

## Current deployment status

The dedicated Worker and D1 database are live as of December 13, 2026 (KST).
The operator completed Workers Paid activation (US$5/month plus usage).
The member schema, DB and EMAIL bindings, production origin, encrypted runtime secrets,
and daily retention trigger (03:17 UTC) are configured. The live route is
`https://youmeclub.com/api/*`. Accounts, email confirmation, and password recovery
are enabled; customer card checkout remains disabled. Production workers.dev and
preview URLs are disabled. The public client was merged and deployed through GitHub Pages.

Live checks used a temporary account at an operator-owned Gmail address. Confirmation
and recovery emails reached the inbox with SPF, DKIM, and DMARC passing. The checks
covered unverified-login rejection, single-use verification, secure session cookies,
login, persisted profile edits, CSRF rejection, logout, password reset, old-session
revocation, old-password rejection, and successful login with the new password.
The temporary account was deleted and its old session and credentials were rejected.
Local and GitHub Actions checks also pass (16 tests).

The www host redirects to the apex domain. Worker origin, email links, cookies, and
API routing use `https://youmeclub.com`. The public client stays closed when the API
is unavailable and does not duplicate phone-demo cards. Its signup/recovery navigation
and real sample-audio playback were checked in the public browser.

Phone evidence is separate: the existing demo log records a 33-second inbound call
on December 12 at 23:31 KST with two-way speech and an age/recording consent prompt.
The reception log records an earlier 79-second inbound call on December 11 at 11:48 KST.
These are existing records, not a newly placed test call. A full three-minute cutoff
test, current reception-prompt end-to-end test, outbound identity approval, and
telephone-provider account separation have not been established by these checks.

## Verify locally or in GitHub Actions

Use Node.js 24 or later:

    node --check server/worker.mjs
    node --check assets/member-client.js
    node --test server/test/*.test.mjs

The tests use an in-memory SQLite database, actual Web Crypto password hashing and
encryption, and a fake mail binding. They do not send real email or use production data.
A passing test suite does not prove Cloudflare routing or email delivery works.

## Production connection

1. Inspect the existing Cloudflare account for youmeclub.com, including the current hosting
   and the apex proxy record. Keep existing site hosting and MX records. Only route
   youmeclub.com/api/* to the member Worker.
2. Reuse the configured `youmeclub-members` D1 database; its verified ID is already in
   server/wrangler.jsonc. Do not create a replacement database.
3. The initial migration is applied. Apply only new migrations to this database.
4. Preserve the existing encrypted runtime secrets. For a genuinely new installation,
   generate independent random secret values. Set PROFILE_KEY to 64 hexadecimal
   characters and AUTH_SECRET to an independent value of at least 64 characters using
   Worker secrets. Never put these values in Git, web JavaScript, public logs, or chat.
   Back them up securely; changing PROFILE_KEY loses access to existing encrypted profiles.
   Changing AUTH_SECRET invalidates email lookup and password verification as well as CSRF.
5. The youmeclub.com sending domain is onboarded; preserve its DNS and existing mail receipt.
   The code sends only from hello@youmeclub.com. Wrangler also restricts the binding sender.
   Cloudflare Workers Free can send only to account-verified destinations;
   arbitrary member addresses require Workers Paid. Inspect the current plan and
   Workers Paid is active for this deployment. Recheck the plan only if delivery regresses.
6. Deploy with MEMBERS_ENABLED=false. Check the /api/capabilities response and D1 migration.
   Use only an owned, authorized test email for initial delivery checks.
7. After sending is available for the intended members, set MEMBERS_ENABLED=true.
   Verify signup, actual confirmation email receipt and link consumption, sign-in,
   profile save/reload, logout, password recovery email receipt, token expiry/replay,
   session revocation, and test account deletion on the live domain.
   Never declare production signup complete before these checks.
8. Confirm /api/checkout remains disabled and no paid call time can be granted by requests.
   Confirm the www-to-apex redirect before relying on account links.
9. Publish the website client and remove account availability claims that conflict
   with the actual capabilities response. The UI stays closed when the server is unavailable.

Official references:
- https://developers.cloudflare.com/d1/worker-api/d1-database/
- https://developers.cloudflare.com/workers/runtime-apis/web-crypto/
- https://developers.cloudflare.com/email-service/get-started/send-emails/
- https://developers.cloudflare.com/email-service/api/send-emails/workers-api/

## Phone access is separate

The public demo is +1 (213) 906-0308 and AI reception is +1 (213) 906-0283.
This account API does not control telephony, paid call time, conversation memory,
or the telephone provider account. Validate telephone operation separately.
