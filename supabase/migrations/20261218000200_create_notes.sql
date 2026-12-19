begin;
create table public.notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  description text not null default '',
  blocks jsonb not null default '[]' check (jsonb_typeof(blocks) = 'array'),
  tag_ids uuid[] not null default '{}',
  color text not null check (color ~ '^#[0-9a-f]{6}$'),
  x int not null check (x >= 0),
  y int not null check (y >= 0)
);
alter table public.notes enable row level security;
revoke all on public.notes from public, anon, authenticated;
grant select, delete on public.notes to authenticated;
grant insert(title,description,blocks,tag_ids,color,x,y),
      update(title,description,blocks,tag_ids,color,x,y) on public.notes to authenticated;
create policy "Manage personal notes" on public.notes for all to authenticated
  using (owner_id = (select auth.uid()) and owner_id = '88e30767-978b-4334-aa50-46f8de448634')
  with check (owner_id = (select auth.uid()) and owner_id = '88e30767-978b-4334-aa50-46f8de448634');
commit;
