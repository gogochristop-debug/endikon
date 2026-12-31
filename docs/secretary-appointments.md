# ENDIKON — Secretary Dashboard and booking foundation

## Scope

Bilingual public page `/el/appointments` and `/en/appointments`, accessible from
contact and footer, plus secretary workspace `/el/secretary` and `/en/secretary`.
Office, online and telephone requests, with manual secretary review.
No legal case detail, documents or portal permissions are collected or granted.
The public demo never takes contact details or sends a request. The secretary
demo uses fictional data and no persistence. The real API stays disabled unless
explicitly configured with its own bindings and authorization.

## Workflow

1. A visitor selects a preferred date/time in Europe/Athens and meeting mode.
2. After intake is explicitly enabled, submit minimal contact details and
   acknowledgement. Online needs email; telephone needs phone; office needs one.
3. Secretary reviews new requests, confirms, declines or cancels them.
4. Confirmation records the status internally. Secretary must contact the
   client personally with the address, phone instructions or meeting link.
5. Confirmed appointments can be completed or cancelled.

No automatic booking, no payment, no automatic notification, no video meeting
creation. The draft assumes one lawyer/calendar, 30-minute slots, a 90-day
request window and a technical 06:00–22:30 preference range, not published
working hours. A preference is not an available slot. Before enabling intake,
agree actual office hours, holidays, durations and permitted dates with Georgia.
Date/time are stored as local Greece wall-clock strings; overnight DST transition
times are excluded. Confirmed/completed appointments have a unique date/time
constraint to prevent double booking; cancellation releases a slot. No actual
schedule or external calendar is connected.

## Independent identity and storage

Do not change existing CRM, admin JWT configuration, database or production.
The new API uses APPOINTMENTS_DB, never DB. Put
`migrations/appointments/0001_appointments.sql` in a new dedicated D1 database
with separate staging and production resources. The migration is NOT applied.
Existing CRM migrations must not be applied to this database.

Configure an Access application for /api/secretary/* and a corresponding
application for /el/secretary and /en/secretary. Restrict each to Georgia's
confirmed professional login. API checks the JWT signature, issuer, expiration,
audience and exact authorized email independently of UI protection.
ACCESS_TEAM_DOMAIN = actual verified Cloudflare team URL.
ACCESS_SECRETARY_AUD = dedicated API Access audience.
ACCESS_SECRETARY_EMAIL = confirmed sole secretary email.
SECRETARY_ENABLED = true only after staging checks.
APPOINTMENTS_RATE_LIMIT = dedicated Cloudflare rate-limit binding.
APPOINTMENTS_ENABLED = true only after separately approved intake readiness.

No email addresses, account identities or secrets have been assumed.
Current role grants bookings only, not admin client/case access. No changes
to Access policies or wrangler.jsonc were made. Public request API is
same-origin, JSON size bounded, idempotent and rate limited. Secretary writes
verify authentication before accessing D1 and use expected-state updates.
D1 triggers record creation and state changes atomically.

## Staging and launch gates

- Approve the secretary account, office schedule, retention/deletion policy,
  privacy wording, anti-abuse/CAPTCHA and personal-data handling.
- Provision isolated staging database, apply the appointment migration there,
  add the dedicated bindings and separate Access application.
- Test authentic JWT including wrong audience and wrong email, denial without
  credentials, second user's denial, double confirmation race on real D1,
  pending/cancelled/confirmed states, idempotent retries and backups.
- Ensure staging does not use or access production data; do not activate intake
  or publish without explicit approval.
- Set up verified professional mailbox (e.g. info@endikon.com only if confirmed),
  sending identity and notifications; do not send confidential legal data in
  reminders. Dedicated WhatsApp Business / Facebook Page integration and online
  meeting links remain separate follow-up phases.
- Configure actual production resources only after explicit approval and all
  staging checks pass. Never reuse the father's data for any other law firm.

## Local verification

`npm run lint`, `npm run typecheck`, `npm run build`,
`node --test scripts/test-appointments.mjs` (Node 24+/SQLite),
and `npm run smoke` against a running Next server. Local SQLite tests check
validation, consent, transitions, idempotency, duplicate slot and audit.
They are not a substitute for real Cloudflare deployment tests.

## Manual contact follow-up

After confirmation, rejection or cancellation, the secretary dashboard shows
a pending-contact indicator. After actually contacting the client by email
or telephone, the secretary can acknowledge the contact. No email, call or
message is ever sent by this action. A receipt records only timestamp, operator,
channel and the current appointment status; it contains no message or legal facts.
The first receipt per status is immutable; repeating it is idempotent. A change
from confirmed to cancelled creates a new contact obligation, not a reused receipt.
The existing status transition remains independent of contact.

Apply both 0001 and additive 0002_contact_receipts.sql to the isolated staging
APPOINTMENTS_DB before testing the secure dashboard. Do not apply 0002 to CRM DB.
Test secretary Access authorization and wrong-status/channel denial; verify SQLite
constraints and retention cascade in staging, then get approval for production.
The demo remains non-persistent; the receipt is not evidence of actual delivery.

## Remote calendar and direct booking (owner direction)

- Preferred secretary mailbox: secretary@endikon.com. The owner selected the
  address; mailbox creation, verified login, sending configuration and access
  policy are still pending. Do not send email or assign Access based on this
  document alone.
- Owner specified 09:00–19:00, one-hour remote appointments, and automatic
  booking when the slot is available. Ten starts per operating day (09:00–18:00),
  Europe/Athens. Operating weekdays/holidays remain unconfirmed. The local demo
  displays only these example hourly times, not real availability.
- For staging use a dedicated JSON configuration in REMOTE_APPOINTMENT_SCHEDULE:
  e.g. {"duration":60,"days":{"1":[{"start":9,"end":19}]},"closedDates":[]}
  where 1=Monday, 7=Sunday. The example is not approved business days. Add each
  confirmed operating day and explicit holidays before activation.
  Missing/invalid schedule disables live remote intake. REMOTE_AUTO_BOOKING_ENABLED
  must be exactly true to reserve remote appointments on submit; otherwise
  the existing manual confirmation flow applies. In-office flow stays manual.
- GET availability returns only open start times and duration, never client
  information. Confirmed and completed intervals are excluded. The isolated
  appointment DB requires additive migration 0003_booking_duration.sql following
  0001 and 0002; it defaults historical appointments to 30 minutes and rejects
  overlapping confirmed/completed intervals even for concurrent operations.
- Automatic reservations are shown as confirmed in the secretary dashboard
  and require separate manual client contact. Meeting links/email automation
  remain unconfigured. No payment, new real mailbox or production deployment.
- Before enabling: confirm weekdays, holidays, privacy/retention, anti-abuse and
  Access settings; test real Cloudflare D1 interval races and idempotent retry,
  rollback plan and mobile calendar. Apply migrations to isolated staging only.

## Paid Teams consultation — isolated sandbox (not approved for live)
The new public booking preview offers Microsoft Teams only, 60 minutes, €40.
The prior public free-booking endpoint is deliberately disabled in this branch.
No live Stripe key, real personal data, email or meeting creation is supported.
Before testing, create a separate staging Worker and a fresh D1 database; apply
appointment migrations 0001–0004 to that database ONLY. Bind it as PAYMENTS_TEST_DB,
never to the existing production appointments database. Configure
STRIPE_TEST_CHECKOUT_ENABLED=true, CHECKOUT_TEST_ORIGIN (exact HTTPS staging origin,
not endikon.com or its subdomains), STRIPE_TEST_SECRET_KEY (sk_test_), and
STRIPE_TEST_WEBHOOK_SECRET (whsec_); keep rate limiting and a reviewed 60-minute
REMOTE_APPOINTMENT_SCHEDULE. The webhook endpoint is /api/appointments/payment-webhook
for checkout.session.completed and checkout.session.expired. Use fictional information
in Stripe sandbox. Verify checkout, cancel, expiry, retry and duplicate webhook delivery.
A hold is reserved before Checkout, with 35-minute session expiry and no booking
less than one hour ahead. Pending slots are released only after verified provider
expiry; ambiguous session creation failures require administrator reconciliation
and cannot be cleared merely by the browser returning. No actual payments are enabled.
For staging secretary visibility only, use the same isolated database for
APPOINTMENTS_DB; pending holds cannot be manually confirmed due to D1 guards.
Before production: confirm weekdays/holidays and taxes/receipt handling, separate
law-office merchant account, cancellation/refund policy, secure client identity/contact
and consent, automated secretary email, Teams meeting generation, reconciliation
and review, then require explicit merge/deployment approval.
