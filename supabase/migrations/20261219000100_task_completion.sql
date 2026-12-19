begin;
alter table public.notes add column completed boolean not null default false;
grant update(completed) on public.notes to authenticated;
commit;
