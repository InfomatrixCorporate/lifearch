begin;
alter table public.notes add column collapsed boolean not null default false;
grant update(collapsed) on public.notes to authenticated;
commit;
