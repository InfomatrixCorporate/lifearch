begin;
create table public.tags (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 50),
  color text not null check (color ~ '^#[0-9a-f]{6}$'),
  icon text,
  position bigint generated always as identity
);
create unique index tags_owner_name on public.tags (owner_id, lower(name));
alter table public.tags enable row level security;
revoke all on public.tags from public, anon, authenticated;
grant select, delete on public.tags to authenticated;
grant insert(name,color,icon), update(name,color,icon) on public.tags to authenticated;
create policy "Manage personal tags" on public.tags for all to authenticated
  using (owner_id = (select auth.uid()) and owner_id = '88e30767-978b-4334-aa50-46f8de448634')
  with check (owner_id = (select auth.uid()) and owner_id = '88e30767-978b-4334-aa50-46f8de448634');

insert into public.tags (owner_id, name, color, icon)
select '88e30767-978b-4334-aa50-46f8de448634'::uuid, name, color, icon from (values
  ('Finance',   '#15936d', 'Wallet'),
  ('Kiddos',    '#e48b16', 'Baby'),
  ('Self',      '#8758d6', 'UserRound'),
  ('Health',    '#dc4963', 'HeartPulse'),
  ('Business',  '#3678db', 'BriefcaseBusiness'),
  ('Expense',   '#e36630', 'ReceiptText'),
  ('Budgets',   '#0896a6', 'ChartPie'),
  ('Relations', '#cf4a99', 'UsersRound')
) as seed(name,color,icon);
commit;
