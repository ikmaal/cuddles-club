import type { MemberSlot } from './coupleSlot'
import { isSupabaseConfigured, supabase } from './supabase'

const LOCAL_BEST = 'sg-guess-best-score'
const LOCAL_PERFECT = 'sg-guess-perfect-5000'

export type LeaderboardRow = {
  couple_id: string
  slot: MemberSlot
  best_classic: number
  best_duel: number
  perfect_5000: number
  updated_at: string
}

export type LeaderboardEntry = {
  slot: MemberSlot
  name: string
  bestClassic: number
  bestDuel: number
  duelWins: number
  duelPlayed: number
  perfect5000: number
  isYou: boolean
}

export type DuelMatchSummary = {
  id: string
  score_a: number
  score_b: number
  updated_at: string
}

export type DuelMatchView = {
  id: string
  completedAt: string
  scoreYou: number
  scoreRival: number
  rivalName: string
  outcome: 'win' | 'loss' | 'tie'
}

export function readLocalPerfect5000(): number {
  try {
    const raw = localStorage.getItem(LOCAL_PERFECT)
    if (!raw) return 0
    const n = Number.parseInt(raw, 10)
    return Number.isFinite(n) ? n : 0
  } catch {
    return 0
  }
}

export function readLocalBestClassic(): number {
  try {
    const raw = localStorage.getItem(LOCAL_BEST)
    if (!raw) return 0
    const n = Number.parseInt(raw, 10)
    return Number.isFinite(n) ? n : 0
  } catch {
    return 0
  }
}

function client() {
  if (!supabase) throw new Error('SUPABASE_NOT_CONFIGURED')
  return supabase
}

export async function fetchCoupleLeaderboard(coupleId: string): Promise<LeaderboardRow[]> {
  if (!isSupabaseConfigured) return []
  const { data, error } = await client()
    .from('sg_guess_leaderboard')
    .select('*')
    .eq('couple_id', coupleId)
  if (error) throw error
  return (data ?? []) as LeaderboardRow[]
}

export const DUEL_HISTORY_PAGE_SIZE = 6

/** All finished duels — used for win totals and best-duel sync (small payload). */
export async function fetchAllDuelMatchStats(coupleId: string): Promise<DuelMatchSummary[]> {
  if (!isSupabaseConfigured) return []
  const { data, error } = await client()
    .from('sg_guess_duels')
    .select('id, score_a, score_b, updated_at')
    .eq('couple_id', coupleId)
    .eq('status', 'summary')
    .order('updated_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as DuelMatchSummary[]
}

export type DuelMatchHistoryPage = {
  items: DuelMatchSummary[]
  total: number
  page: number
  pageSize: number
}

export async function fetchDuelMatchHistoryPage(
  coupleId: string,
  page: number,
  pageSize = DUEL_HISTORY_PAGE_SIZE,
): Promise<DuelMatchHistoryPage> {
  if (!isSupabaseConfigured) {
    return { items: [], total: 0, page, pageSize }
  }

  const safePage = Math.max(0, page)
  const from = safePage * pageSize
  const to = from + pageSize - 1

  const { data, error, count } = await client()
    .from('sg_guess_duels')
    .select('id, score_a, score_b, updated_at', { count: 'exact' })
    .eq('couple_id', coupleId)
    .eq('status', 'summary')
    .order('updated_at', { ascending: false })
    .range(from, to)

  if (error) throw error

  return {
    items: (data ?? []) as DuelMatchSummary[],
    total: count ?? 0,
    page: safePage,
    pageSize,
  }
}

/** Push each player’s peak duel total from saved matches into leaderboard rows. */
export async function syncDuelBestsFromHistory(
  coupleId: string | null,
  slot: MemberSlot | null,
  matches: DuelMatchSummary[],
): Promise<void> {
  if (!coupleId || !slot || !matches.length) return
  const peak =
    slot === 'a'
      ? Math.max(...matches.map((m) => m.score_a), 0)
      : Math.max(...matches.map((m) => m.score_b), 0)
  if (peak > 0) await reportDuelScore(coupleId, slot, peak)
}

type LeaderboardSnapshot = {
  best_classic: number
  best_duel: number
  perfect_5000: number
}

async function readLeaderboardSnapshot(
  coupleId: string,
  slot: MemberSlot,
): Promise<LeaderboardSnapshot> {
  const { data: existing } = await client()
    .from('sg_guess_leaderboard')
    .select('best_classic, best_duel, perfect_5000')
    .eq('couple_id', coupleId)
    .eq('slot', slot)
    .maybeSingle()

  return {
    best_classic: existing?.best_classic ?? 0,
    best_duel: existing?.best_duel ?? 0,
    perfect_5000: existing?.perfect_5000 ?? 0,
  }
}

/** Record one 5,000-point round (classic or live duel). */
export async function reportPerfect5000(
  coupleId: string | null,
  slot: MemberSlot | null,
): Promise<void> {
  const localNext = readLocalPerfect5000() + 1
  try {
    localStorage.setItem(LOCAL_PERFECT, String(localNext))
  } catch {
    /* storage blocked */
  }

  if (!coupleId || !slot || !isSupabaseConfigured) return

  const snap = await readLeaderboardSnapshot(coupleId, slot)
  const perfect_5000 = snap.perfect_5000 + 1

  const { error } = await client().from('sg_guess_leaderboard').upsert(
    {
      couple_id: coupleId,
      slot,
      best_classic: snap.best_classic,
      best_duel: snap.best_duel,
      perfect_5000,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'couple_id,slot' },
  )
  if (error) throw error

  try {
    localStorage.setItem(LOCAL_PERFECT, String(Math.max(localNext, perfect_5000)))
  } catch {
    /* storage blocked */
  }
}

export async function reportClassicScore(
  coupleId: string | null,
  slot: MemberSlot | null,
  totalScore: number,
): Promise<void> {
  const localBest = readLocalBestClassic()
  const nextBest = Math.max(localBest, totalScore)
  if (nextBest > localBest) {
    try {
      localStorage.setItem(LOCAL_BEST, String(nextBest))
    } catch {
      /* storage blocked */
    }
  }

  if (!coupleId || !slot || !isSupabaseConfigured || totalScore <= 0) return

  const snap = await readLeaderboardSnapshot(coupleId, slot)
  const best_classic = Math.max(snap.best_classic, totalScore)

  const { error } = await client().from('sg_guess_leaderboard').upsert(
    {
      couple_id: coupleId,
      slot,
      best_classic,
      best_duel: snap.best_duel,
      perfect_5000: snap.perfect_5000,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'couple_id,slot' },
  )
  if (error) throw error
}

export async function reportDuelScore(
  coupleId: string | null,
  slot: MemberSlot | null,
  totalScore: number,
): Promise<void> {
  if (!coupleId || !slot || !isSupabaseConfigured || totalScore <= 0) return

  const snap = await readLeaderboardSnapshot(coupleId, slot)
  const best_duel = Math.max(snap.best_duel, totalScore)

  await client().from('sg_guess_leaderboard').upsert(
    {
      couple_id: coupleId,
      slot,
      best_classic: snap.best_classic,
      best_duel,
      perfect_5000: snap.perfect_5000,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'couple_id,slot' },
  )
}

function statsFromDuelMatches(matches: DuelMatchSummary[]) {
  const stats = {
    a: { best: 0, wins: 0, played: 0 },
    b: { best: 0, wins: 0, played: 0 },
  }

  for (const match of matches) {
    stats.a.played += 1
    stats.b.played += 1
    stats.a.best = Math.max(stats.a.best, match.score_a)
    stats.b.best = Math.max(stats.b.best, match.score_b)
    if (match.score_a > match.score_b) stats.a.wins += 1
    else if (match.score_b > match.score_a) stats.b.wins += 1
  }

  return stats
}

export function mergeLeaderboard(
  rows: LeaderboardRow[],
  profile: { nameYou: string; namePartner: string },
  mySlot: MemberSlot | null,
  matches: DuelMatchSummary[] = [],
): LeaderboardEntry[] {
  const youLabel = profile.nameYou || 'You'
  const partnerLabel = profile.namePartner || 'Partner'
  const duelStats = statsFromDuelMatches(matches)

  const localClassic = readLocalBestClassic()
  const localPerfect = readLocalPerfect5000()

  const entries: LeaderboardEntry[] = [
    {
      slot: 'a',
      name: mySlot === 'a' ? youLabel : mySlot === 'b' ? partnerLabel : 'Player A',
      bestClassic: rows.find((r) => r.slot === 'a')?.best_classic ?? (mySlot === 'a' ? localClassic : 0),
      bestDuel: Math.max(rows.find((r) => r.slot === 'a')?.best_duel ?? 0, duelStats.a.best),
      duelWins: duelStats.a.wins,
      duelPlayed: duelStats.a.played,
      perfect5000: rows.find((r) => r.slot === 'a')?.perfect_5000 ?? (mySlot === 'a' ? localPerfect : 0),
      isYou: mySlot === 'a',
    },
    {
      slot: 'b',
      name: mySlot === 'b' ? youLabel : mySlot === 'a' ? partnerLabel : 'Player B',
      bestClassic: rows.find((r) => r.slot === 'b')?.best_classic ?? (mySlot === 'b' ? localClassic : 0),
      bestDuel: Math.max(rows.find((r) => r.slot === 'b')?.best_duel ?? 0, duelStats.b.best),
      duelWins: duelStats.b.wins,
      duelPlayed: duelStats.b.played,
      perfect5000: rows.find((r) => r.slot === 'b')?.perfect_5000 ?? (mySlot === 'b' ? localPerfect : 0),
      isYou: mySlot === 'b',
    },
  ]

  if (mySlot === 'a' && localClassic > entries[0].bestClassic) entries[0].bestClassic = localClassic
  if (mySlot === 'b' && localClassic > entries[1].bestClassic) entries[1].bestClassic = localClassic
  if (mySlot === 'a' && localPerfect > entries[0].perfect5000) entries[0].perfect5000 = localPerfect
  if (mySlot === 'b' && localPerfect > entries[1].perfect5000) entries[1].perfect5000 = localPerfect

  return entries
}

export function sortByPerfect5000(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries].sort((a, b) => b.perfect5000 - a.perfect5000)
}

export function sortByClassic(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries].sort((a, b) => b.bestClassic - a.bestClassic)
}

export function sortByDuel(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries].sort((a, b) => {
    if (b.duelWins !== a.duelWins) return b.duelWins - a.duelWins
    return b.bestDuel - a.bestDuel
  })
}

export function mapDuelMatchesForViewer(
  matches: DuelMatchSummary[],
  profile: { nameYou: string; namePartner: string },
  mySlot: MemberSlot | null,
): DuelMatchView[] {
  if (!mySlot) return []

  const rivalName = profile.namePartner || 'Partner'

  return matches.map((match) => {
    const scoreYou = mySlot === 'a' ? match.score_a : match.score_b
    const scoreRival = mySlot === 'a' ? match.score_b : match.score_a
    let outcome: DuelMatchView['outcome'] = 'tie'
    if (scoreYou > scoreRival) outcome = 'win'
    else if (scoreRival > scoreYou) outcome = 'loss'

    return {
      id: match.id,
      completedAt: match.updated_at,
      scoreYou,
      scoreRival,
      rivalName,
      outcome,
    }
  })
}

export function formatDuelMatchWhen(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''

  const now = Date.now()
  const diffMs = now - date.getTime()
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))

  if (diffDays < 1) {
    return new Intl.DateTimeFormat(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    }).format(date)
  }
  if (diffDays < 7) {
    return new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(date)
  }
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(date)
}