create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('income', 'expense')),
  amount numeric(12, 2) not null check (amount > 0),
  created_at timestamptz not null default now()
);

create index if not exists transactions_user_created_at_idx
  on public.transactions (user_id, created_at desc);

alter table public.transactions enable row level security;

create policy "Users can read their own transactions"
  on public.transactions for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can add their own transactions"
  on public.transactions for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

grant select, insert on table public.transactions to authenticated;
