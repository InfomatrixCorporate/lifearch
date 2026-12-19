-- NULL hides the description row. Empty text keeps the add-description prompt.
alter table public.notes alter column description drop not null;
