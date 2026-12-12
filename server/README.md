# YouMeClub account service

This service adds email-confirmed accounts, sign-in, profile editing, password recovery,
logout, account deletion, and retention cleanup on the existing YouMeClub domain.
It uses only Cloudflare Workers, D1 and Cloudflare Email Service. Card payments stay disabled.
No phone balance, paid entitlement, agent memory, or dedicated telephone number is granted by this API.

## Current deployment status

Prepared in source; **not connected to the production domain**.
Cloudflare dashboard access was declined during this work. No alternative access path was used.
The Cloudflare account, existing Worker/D1 resources, DNS proxy status and email plan
must be inspected before deploying. Do not create duplicate resources without checking.

## Verify locally or in GitHub Actions

Use Node.js 24 or later:

    node --check server/worker.mjs
    node --check assets/member-client.js
    node --test server/test/member-api.test.mjs

The tests use an in-memory SQLite database, actual Web Crypto password hashing and
encryption, and a fake mail binding. They do not send real email or use production data.
A passing test suite does not prove Cloudflare routing or email delivery works.

## Production connection

1. Inspect the existing Cloudflare account for youmeclub.com, including the current hosting
   and proxied www record. Keep existing site hosting and MX records. Only route
   www.youmeclub.com/api/* to the member Worker.
2. Reuse an existing dedicated YouMeClub D1 database if suitable, otherwise create one
   named youmeclub-members. Replace the explicit database ID placeholder in
   server/wrangler.jsonc with the verified ID.
3. Apply server/migrations/0001_members.sql to that database.
4. Generate two independent 32-byte random secret values. Set PROFILE_KEY to 64 hexadecimal
   characters and AUTH_SECRET to an independent value of at least 64 characters using
   Worker secrets. Never put these values in Git, web JavaScript, public logs, or chat.
   Back them up securely; changing PROFILE_KEY loses access to existing encrypted profiles.
   Changing AUTH_SECRET invalidates email lookup and password verification as well as CSRF.
5. Onboard youmeclub.com for Cloudflare Email Sending. Preserve existing mail receipt.
   Restrict the binding sender to hello@youmeclub.com.
   Cloudflare Workers Free can send only to account-verified destinations;
   arbitrary member addresses require Workers Paid. Inspect the current plan and
   obtain authorization before adding a subscription or other cost.
6. Deploy with MEMBERS_ENABLED=false. Check the /api/capabilities response and D1 migration.
   Use only an owned, authorized test email for initial delivery checks.
7. After sending is available for the intended members, set MEMBERS_ENABLED=true.
   Verify signup, actual confirmation email receipt and link consumption, sign-in,
   profile save/reload, logout, password recovery email receipt, token expiry/replay,
   session revocation, and test account deletion on the live domain.
   Never declare production signup complete before these checks.
8. Confirm /api/checkout remains disabled and no paid call time can be granted by requests.
   Confirm apex-to-www redirect behavior before relying on account links.
9. Publish the website client and remove account availability claims that conflict
   with the actual capabilities response. The UI stays closed when the server is unavailable.

Official references:
- https://developers.cloudflare.com/d1/worker-api/d1-database/
- https://developers.cloudflare.com/workers/runtime-apis/web-crypto/
- https://developers.cloudflare.com/email-service/get-started/send-emails/
- https://developers.cloudflare.com/email-service/api/send-emails/workers-api/

## Phone work still separate

The approved public numbers are questions +1 213 906 0283 and demo +1 213 906 0308,
with +1 213 906 0313 in reserve. The demo configuration was previously published
with a 3-minute limit, adult confirmation, recording/transcription consent and the
approved prices. External telephone call verification remains outstanding.

Telnyx's December 11 support reply allows sysjw3 signup. The destination account
must be verified and funded, with new SIP and outbound profiles configured and tested,
before internal port-in and source port-out approval. Existing prepaid funds and old
records remain in sysjw2; future usage and invoices move after cutover.
A port fee can apply and a credit must be requested after completion.
The source account's active service must remain intact until destination tests succeed.
Retell agents, numbers, call records and billing workspace also require verification
and migration to the YouMeClub workspace. No transfer or new charge was performed here.
