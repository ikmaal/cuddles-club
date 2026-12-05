-- Track count of 5,000-point rounds per player. Run once if leaderboard table already exists.

alter table public.sg_guess_leaderboard
  add column if not exists perfect_5000 int not null default 0;