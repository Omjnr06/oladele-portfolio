-- Test logins for tests/data (CI and local only; never run against Neon).
do $$
begin
  if not exists (select from pg_roles where rolname = 'app') then
    create role app login password 'app';
  end if;
  if not exists (select from pg_roles where rolname = 'skiprls') then
    create role skiprls login password 'skiprls' bypassrls;
  end if;
  alter role app login password 'app';
end $$;
