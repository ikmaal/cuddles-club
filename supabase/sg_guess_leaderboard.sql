-- Classic / duel bests per couple member (Leaderboard tab). Run once in SQL Editor.

create table if not exists public.sg_guess_leaderboard (
  couple_id uuid not null references public.couples (id) on delete cascade,
  slot text not null check (slot in ('a', 'b')),
  best_classic int not null default 0,
  best_duel int not null default 0,
  perfect_5000 int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (couple_id, slot)
);

alter table public.sg_guess_leaderboard enable row level security;

drop policy if exists "sg_lb_select" on public.sg_guess_leaderboard;
drop policy if exists "sg_lb_upsert" on public.sg_guess_leaderboard;

create policy "sg_lb_select"
  on public.sg_guess_leaderboard for select
  using (couple_id = public.user_couple_id());

create policy "sg_lb_upsert"
  on public.sg_guess_leaderboard for all
  using (couple_id = public.user_couple_id())
  with check (
    couple_id = public.user_couple_id()
    and slot = public.user_couple_slot()
  );

-- alter publication supabase_realtime add table public.sg_guess_leaderboard;