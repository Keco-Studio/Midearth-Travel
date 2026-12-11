-- Business-level optimistic-lock conflicts must not use PostgreSQL's
-- serialization_failure code. PostgREST maps PT409 to one HTTP 409 response,
-- while 40001 can be retried by transaction infrastructure.
do $rpc_conflict_codes$
declare
  function_oid regprocedure;
  function_definition text;
begin
  foreach function_oid in array array[
    'public.persist_hot_sales_state(jsonb,jsonb,timestamptz)'::regprocedure,
    'public.persist_linked_homepage_tour_state(jsonb,jsonb)'::regprocedure
  ]
  loop
    select pg_get_functiondef(function_oid)
    into function_definition;

    if strpos(function_definition, '''40001''') > 0 then
      execute replace(function_definition, '''40001''', '''PT409''');
    elsif strpos(function_definition, '''PT409''') = 0 then
      raise exception 'Expected conflict SQLSTATE was not found in %', function_oid;
    end if;
  end loop;
end;
$rpc_conflict_codes$;

-- Supabase's direct default grants to API roles are separate from PUBLIC.
-- Revoke every client-facing role explicitly for these SECURITY DEFINER RPCs.
revoke all on function public.accept_admin_invitation(uuid, text, text, text)
  from public, anon, authenticated;
revoke all on function public.persist_hot_sales_state(jsonb, jsonb, timestamptz)
  from public, anon, authenticated;
revoke all on function public.persist_linked_homepage_tour_state(jsonb, jsonb)
  from public, anon, authenticated;
revoke all on function public.persist_tour_order(jsonb)
  from public, anon, authenticated;

grant execute on function public.accept_admin_invitation(uuid, text, text, text)
  to service_role;
grant execute on function public.persist_hot_sales_state(jsonb, jsonb, timestamptz)
  to service_role;
grant execute on function public.persist_linked_homepage_tour_state(jsonb, jsonb)
  to service_role;
grant execute on function public.persist_tour_order(jsonb)
  to service_role;

-- Future postgres-owned public functions require an explicit API-role grant.
alter default privileges for role postgres in schema public
  revoke execute on functions from public, anon, authenticated;
