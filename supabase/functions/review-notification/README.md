# review-notification

Sends an email to the admin when a new row is inserted into `public.reviews`.
This is the **actual, verified production architecture** (checked directly
against the live database):

```
public.reviews INSERT
  -> trigger "review-notification-on-insert" (AFTER INSERT, FOR EACH ROW)
  -> public.notify_review_insert()  [SECURITY DEFINER PL/pgSQL function]
  -> reads REVIEW_WEBHOOK_SECRET from Supabase Vault (vault.decrypted_secrets)
  -> net.http_post(...)  [pg_net extension]
  -> this Edge Function -> validates x-webhook-secret -> Resend
```

Not a Dashboard "Database Webhook" and not `supabase_functions.http_request`
— this project's hosted Postgres doesn't expose that wrapper. The trigger
calls `pg_net`'s `net.http_post` directly from a `SECURITY DEFINER` function.
See `supabase/review-notification-webhook.sql` for the exact, idempotent SQL.

## Required DB pieces (already set up in production)

- `pg_net` extension (schema `extensions`)
- A secret named `REVIEW_WEBHOOK_SECRET` stored in Supabase Vault — same
  value as the Edge Function secret of the same name below
- `public.notify_review_insert()` — reads the secret from Vault, never
  hardcodes it
- Trigger `review-notification-on-insert`, `AFTER INSERT ON public.reviews`
  (fires on INSERT only — publishing/hiding/deleting a review never
  triggers it)

## Secrets (Edge Function only — never in the Next.js app's `.env.local`)

Set via `supabase secrets set --env-file supabase/functions/review-notification/.env`
(create that file locally from `.env.example` in this folder — it's
gitignored) or one at a time in the Dashboard under **Project Settings →
Edge Functions → Secrets**:

| Secret | Purpose |
|---|---|
| `REVIEW_WEBHOOK_SECRET` | Shared secret the trigger sends in `x-webhook-secret`. Must match the value stored in Vault (see `review-notification-webhook.sql`, step B). Generate with `openssl rand -hex 32`. |
| `RESEND_API_KEY` | Resend API key, "Sending access" scope is enough. |
| `ADMIN_NOTIFICATION_EMAIL` | Where the notification goes. To change it later: update just this one secret, no redeploy of code needed. |
| `EMAIL_FROM` | Sender address. `onboarding@resend.dev` until a domain is verified in Resend (can only deliver to the Resend account's own email); after verifying a domain, change to e.g. `Monica Ceruolo <notifiche@yourdomain.ch>`. |
| `SITE_URL` | Used to build the `Gestisci recensioni` link (`${SITE_URL}/admin/reviews`). No trailing slash. |

## Deploy

```
supabase functions deploy review-notification
```

`supabase/config.toml` disables the platform's JWT check for this one
function (it's called by the DB trigger, not a signed-in user) — the
function does its own auth via `x-webhook-secret` instead, see `index.ts`.

## Changing the admin's email later

Update the `ADMIN_NOTIFICATION_EMAIL` secret and redeploy nothing — Edge
Function secrets take effect on the next invocation.

## Local logic testing (no Deno/Supabase CLI required)

The payload validation, HTML escaping, idempotency key and email content
are pure functions with zero Deno-specific syntax, importable from plain
Node via `tsx` for testing without a live Resend key — see the audit
report for the exact test run and its results.
