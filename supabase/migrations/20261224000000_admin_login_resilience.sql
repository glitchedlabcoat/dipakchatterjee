-- 20261224000000_admin_login_resilience.sql
--
-- Admin sign-in (2FA) resilience, after the 24 Dec 2026 lockout: Brevo's
-- outage refused every login-code email and the dashboard offered no way
-- in except switching 2FA off. Additive and re-runnable; nothing is
-- dropped or rewritten.
--
--   1. admin_otp_codes: the live code is kept encrypted (AES-256-GCM, key
--      derived from APP_ENCRYPTION_KEY, never in the database) for its
--      10 minutes, so "Send the code again" re-sends the SAME code: there
--      is only ever one valid code, and whichever email arrives first
--      works. last_sent_at/send_count record what Brevo accepted.
--   2. admin_login_events: an audit trail of the second step (codes sent
--      or refused by Brevo, codes accepted or rejected, recovery codes
--      issued, used or rejected). Never holds a code, a hash of one, or a
--      full email address. Read by the dashboard through the service role
--      after requireAdmin(); no client policies.
--   3. admin_recovery_codes: owner-issued, single-use, short-lived (at
--      most 24 hours) recovery codes, stored only as a SHA-256 hash of a
--      100-bit random code. Issued with scripts/issue-admin-recovery-code.ts
--      through the owner's own Supabase access. Issuing and using one is
--      written to admin_login_events by a trigger, in the same transaction,
--      so neither can happen unaudited.

begin;
set local lock_timeout = '5s';

alter table public.admin_otp_codes
  add column if not exists code_ciphertext text,
  add column if not exists last_sent_at timestamptz,
  add column if not exists send_count integer not null default 0;

create table if not exists public.admin_login_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  user_id uuid references public.profiles(id) on delete set null,
  event text not null,
  recipient_masked text,
  provider_message_id text,
  detail text,
  constraint admin_login_events_event check (event in (
    'code_sent', 'code_send_failed', 'code_verified', 'code_rejected',
    'recovery_issued', 'recovery_used', 'recovery_rejected'
  )),
  constraint admin_login_events_detail_length check (detail is null or char_length(detail) <= 500),
  constraint admin_login_events_recipient_length check (recipient_masked is null or char_length(recipient_masked) <= 200),
  constraint admin_login_events_message_id_length check (provider_message_id is null or char_length(provider_message_id) <= 255)
);
create index if not exists admin_login_events_created_at_idx on public.admin_login_events (created_at desc);
create index if not exists admin_login_events_user_event_idx on public.admin_login_events (user_id, event, created_at desc);
alter table public.admin_login_events enable row level security;
revoke all on public.admin_login_events from anon, authenticated;

create table if not exists public.admin_recovery_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  code_hash text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz,
  constraint admin_recovery_codes_hash_unique unique (code_hash),
  constraint admin_recovery_codes_hash_format check (code_hash ~ '^[0-9a-f]{64}$'),
  constraint admin_recovery_codes_lifetime check (expires_at > created_at and expires_at <= created_at + interval '24 hours')
);
create index if not exists admin_recovery_codes_user_idx on public.admin_recovery_codes (user_id) where used_at is null;
alter table public.admin_recovery_codes enable row level security;
revoke all on public.admin_recovery_codes from anon, authenticated;

create or replace function public.audit_admin_recovery_code()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.admin_login_events (user_id, event, detail)
    values (
      new.user_id,
      'recovery_issued',
      'valid until ' || to_char(new.expires_at at time zone 'Asia/Kolkata', 'DD Mon YYYY, HH24:MI') || ' IST'
    );
  elsif tg_op = 'UPDATE' and old.used_at is null and new.used_at is not null then
    insert into public.admin_login_events (user_id, event, detail)
    values (new.user_id, 'recovery_used', 'issued ' || to_char(new.created_at at time zone 'Asia/Kolkata', 'DD Mon YYYY, HH24:MI') || ' IST');
  end if;
  return new;
end;
$$;
revoke all on function public.audit_admin_recovery_code() from public, anon, authenticated;

drop trigger if exists admin_recovery_codes_audit on public.admin_recovery_codes;
create trigger admin_recovery_codes_audit
  after insert or update of used_at on public.admin_recovery_codes
  for each row execute function public.audit_admin_recovery_code();

commit;

notify pgrst, 'reload schema';
