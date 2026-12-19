begin;
-- Notes and tasks share the canvas, tags, checklist blocks and ownership policy.
alter table public.notes
  add column kind text not null default 'note' check (kind in ('note', 'task')),
  add column due_date date,
  add column priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent'));
grant insert(kind,due_date,priority), update(kind,due_date,priority) on public.notes to authenticated;
commit;
