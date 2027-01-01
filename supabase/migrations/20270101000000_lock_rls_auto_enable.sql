-- Lock down public.rls_auto_enable().
--
-- This function was made outside these migrations. It is a SECURITY DEFINER
-- function that turns on Row Level Security for new tables, and anon and
-- authenticated could call it through /rest/v1/rpc/rls_auto_enable.
--
-- An event trigger runs its function without checking EXECUTE, so taking the
-- permission away does not stop it. That is only true for an event trigger,
-- so this checks first and stops, changing nothing, if it is anything else.
--
-- A database without the function (a fresh rebuild) is left alone.
-- Safe to run again.

do $$
declare
  fn regprocedure := to_regprocedure('public.rls_auto_enable()');
begin
  if fn is null then
    raise notice 'public.rls_auto_enable() does not exist here. Nothing to do.';
    return;
  end if;

  if (select p.prorettype <> 'event_trigger'::regtype from pg_catalog.pg_proc p where p.oid = fn)
    or not exists (select 1 from pg_catalog.pg_event_trigger e where e.evtfoid = fn)
  then
    raise exception 'STOP: public.rls_auto_enable() is not used by an event trigger. Nothing was changed.';
  end if;

  execute 'revoke execute on function public.rls_auto_enable() from public, anon, authenticated';

  -- A revoke by a role that did not grant the permission only warns.
  if has_function_privilege('anon', fn, 'execute') or has_function_privilege('authenticated', fn, 'execute') then
    raise exception 'STOP: anon or authenticated can still run public.rls_auto_enable(). Nothing was changed.';
  end if;
end
$$;
