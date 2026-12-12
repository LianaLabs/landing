-- Atomic OTP verification: row lock + advisory lock around the
-- attempt-count check, increment, and one-time consumption so concurrent
-- requests cannot bypass the 5-attempt limit. Supersedes the multi-request
-- check-then-patch sequence in the chat-inbox Edge Function.

create or replace function public.verify_consultation_otp(
  p_email text,
  p_code_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_otp public.consultation_otps;
begin
  if p_code_hash !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('ok', false);
  end if;

  perform pg_advisory_xact_lock(hashtextextended('otp-verify:' || lower(btrim(p_email)), 0));

  select * into v_otp
    from public.consultation_otps
    where email = lower(btrim(p_email))
      and consumed_at is null
    order by created_at desc
    limit 1
    for update;

  if not found then
    return jsonb_build_object('ok', false);
  end if;

  if v_otp.expires_at < now() or v_otp.attempts >= 5 then
    update public.consultation_otps
      set consumed_at = now()
      where id = v_otp.id;
    return jsonb_build_object('ok', false);
  end if;

  if v_otp.code_hash <> p_code_hash then
    update public.consultation_otps
      set attempts = attempts + 1
      where id = v_otp.id;
    return jsonb_build_object('ok', false);
  end if;

  update public.consultation_otps
    set consumed_at = now()
    where id = v_otp.id;

  return jsonb_build_object('ok', true, 'otp_id', v_otp.id);
end;
$$;

revoke all on function public.verify_consultation_otp(text, text)
  from public, anon, authenticated;
grant execute on function public.verify_consultation_otp(text, text) to service_role;
