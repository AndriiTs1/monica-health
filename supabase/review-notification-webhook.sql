-- ============================================================================
-- review-notification-webhook.sql
--
-- Canonical, reproducible setup for the review-notification email trigger.
-- This mirrors the ACTUAL architecture verified running in production
-- (checked directly against the live project via `supabase db query
-- --linked`):
--
--   public.reviews INSERT
--     -> trigger "review-notification-on-insert" (AFTER INSERT, FOR EACH ROW)
--     -> public.notify_review_insert()  [SECURITY DEFINER]
--     -> reads REVIEW_WEBHOOK_SECRET from vault.decrypted_secrets (never
--        hardcoded anywhere in this file)
--     -> net.http_post(...) to the deployed review-notification Edge Function
--     -> Edge Function validates x-webhook-secret itself, then calls Resend
--
-- This project's hosted Postgres does NOT expose
-- supabase_functions.http_request (that convenience wrapper isn't available
-- on every project). pg_net's own net.http_post, called directly from a
-- SECURITY DEFINER function, is the mechanism that actually works here and
-- is exactly what production runs today — do not reintroduce
-- supabase_functions.http_request.
--
-- Idempotent / re-runnable: safe to run multiple times. Never touches
-- public.reviews data — no DELETE/UPDATE/TRUNCATE on reviews anywhere in
-- this file, only DDL on the trigger/function.
--
-- Prerequisites:
--   1. review-notification Edge Function already deployed, with
--      REVIEW_WEBHOOK_SECRET / RESEND_API_KEY / ADMIN_NOTIFICATION_EMAIL /
--      EMAIL_FROM / SITE_URL set as function secrets.
--   2. The REVIEW_WEBHOOK_SECRET value stored once in Supabase Vault (see
--      step B below) — the SAME value as the REVIEW_WEBHOOK_SECRET Edge
--      Function secret.
-- ============================================================================

-- A. pg_net must be enabled. Hosted Supabase projects have it by default;
-- this is a no-op if it's already installed. Never disabled/recreated here.
create extension if not exists pg_net with schema extensions;

-- B. Store the webhook secret in Vault. The value itself is never written
-- in this file. Run ONE of the following, with the real value substituted,
-- interactively (Dashboard SQL editor or `supabase db query --linked`) --
-- never commit a filled-in version of either statement:
--
--   -- first time:
--   select vault.create_secret('<REVIEW_WEBHOOK_SECRET value>', 'REVIEW_WEBHOOK_SECRET');
--
--   -- rotating an existing one:
--   select vault.update_secret(
--     (select id from vault.secrets where name = 'REVIEW_WEBHOOK_SECRET'),
--     '<new value>'
--   );

create or replace function public.notify_review_insert()
returns trigger
language plpgsql
security definer
set search_path = public, vault, net
as $$
declare
  webhook_secret text;
begin
  select decrypted_secret
  into webhook_secret
  from vault.decrypted_secrets
  where name = 'REVIEW_WEBHOOK_SECRET'
  limit 1;

  if webhook_secret is null then
    raise warning 'REVIEW_WEBHOOK_SECRET not found in Vault';
    return new;
  end if;

  perform net.http_post(
    url := 'https://kdmfkzohdegrrxymgbgr.supabase.co/functions/v1/review-notification',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-webhook-secret', webhook_secret
    ),
    body := jsonb_build_object(
      'type', 'INSERT',
      'table', 'reviews',
      'schema', 'public',
      'record', to_jsonb(new)
    )
  );

  return new;
end;
$$;

-- C. Trigger — idempotent via drop-if-exists. Only drops/recreates the
-- trigger definition itself, never touches rows in public.reviews.
drop trigger if exists "review-notification-on-insert" on public.reviews;

create trigger "review-notification-on-insert"
after insert on public.reviews
for each row
execute function public.notify_review_insert();

-- Fires on INSERT only — publishing, hiding or deleting a review
-- (UPDATE/DELETE on this table) never triggers this webhook. The Edge
-- Function itself independently re-checks payload.type === "INSERT" too,
-- in case this trigger definition is ever widened to more events later.
