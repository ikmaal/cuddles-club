import { useEffect, useMemo, useState } from 'react'
import { BackIcon, BoltIcon, DiceIcon, StarIcon } from '../Icons'
import type { MemberSlot } from '../../lib/coupleSlot'
import {
  DUEL_HISTORY_PAGE_SIZE,
  fetchAllDuelMatchStats,
  fetchCoupleLeaderboard,
  fetchDuelMatchHistoryPage,
  formatDuelMatchWhen,
  mapDuelMatchesForViewer,
  mergeLeaderboard,
  sortByClassic,
  sortByDuel,
  sortByPerfect5000,
  syncDuelBestsFromHistory,
  type DuelMatchView,
  type LeaderboardEntry,
} from '../../lib/sgGuessLeaderboard'
import { isSupabaseConfigured } from '../../lib/supabase'

type SgGuessLeaderboardPanelProps = {
  coupleId: string | null
  slot: MemberSlot | null
  profile: { nameYou: string; namePartner: string }
  onBack?: () => void
}

function RankList({
  entries,
  metric,
  accentClass,
}: {
  entries: LeaderboardEntry[]
  metric: 'classic' | 'duel'
  accentClass: string
}) {
  return (
    <ol className="sg-lb__list">
      {entries.map((row, index) => {
        const score = metric === 'classic' ? row.bestClassic : row.bestDuel
        const leading =
          index === 0 &&
          (metric === 'classic'
            ? score > 0
            : row.duelWins > 0 || score > 0)

        return (
          <li
            key={`${metric}-${row.slot}`}
            className={`sg-lb__row${row.isYou ? ' sg-lb__row--you' : ''}${leading ? ' sg-lb__row--lead' : ''}`}
          >
            <span className="sg-lb__rank">{index + 1}</span>
            <div className="sg-lb__meta">
              <span className="sg-lb__name">
                {row.name}
                {row.isYou ? <span className="sg-lb__you">You</span> : null}
              </span>
              <span className={`sg-lb__score ${accentClass}`}>
                {metric === 'classic' ? score.toLocaleString() : score > 0 ? score.toLocaleString() : '—'}
                {metric === 'classic' ? ' pts' : score > 0 ? ' pts' : ''}
              </span>
            </div>
            {metric === 'classic' ? (
              <span className="sg-lb__sub">
                {row.bestDuel > 0 ? `Best live duel: ${row.bestDuel.toLocaleString()} pts` : null}
                {row.bestDuel > 0 && row.perfect5000 > 0 ? ' · ' : null}
                {row.perfect5000 > 0
                  ? `${row.perfect5000.toLocaleString()}× 5,000 pt round${row.perfect5000 === 1 ? '' : 's'}`
                  : row.bestDuel <= 0
                    ? 'No 5,000 pt rounds yet'
                    : null}
              </span>
            ) : null}
            {metric === 'duel' ? (
              <span className="sg-lb__sub">
                {row.duelPlayed > 0
                  ? `${row.duelWins} win${row.duelWins === 1 ? '' : 's'} · ${row.duelPlayed} match${row.duelPlayed === 1 ? '' : 'es'}`
                  : 'No live duels yet'}
                {row.perfect5000 > 0
                  ? ` · ${row.perfect5000.toLocaleString()}× 5,000 pt round${row.perfect5000 === 1 ? '' : 's'}`
                  : ''}
              </span>
            ) : null}
          </li>
        )
      })}
      {metric === 'duel' && !entries.some((e) => e.duelPlayed > 0) ? (
        <p className="sg-lb__empty">Finish a live 1v1 lobby to appear here.</p>
      ) : null}
    </ol>
  )
}

function PerfectRankList({ entries }: { entries: LeaderboardEntry[] }) {
  const hasAny = entries.some((e) => e.perfect5000 > 0)

  return (
    <>
      <ol className="sg-lb__list">
        {entries.map((row, index) => {
          const leading = index === 0 && row.perfect5000 > 0
          return (
            <li
              key={`perfect-${row.slot}`}
              className={`sg-lb__row sg-lb__row--perfect${row.isYou ? ' sg-lb__row--you' : ''}${leading ? ' sg-lb__row--lead' : ''}`}
            >
              <span className="sg-lb__rank">{index + 1}</span>
              <div className="sg-lb__meta">
                <span className="sg-lb__name">
                  {row.name}
                  {row.isYou ? <span className="sg-lb__you">You</span> : null}
                </span>
                <span className="sg-lb__score sg-lb__score--perfect">
                  {row.perfect5000.toLocaleString()}
                </span>
              </div>
              <span className="sg-lb__sub">
                {row.perfect5000 === 1 ? 'Full-score round' : 'Full-score rounds'} (5,000 pts each)
              </span>
            </li>
          )
        })}
      </ol>
      {!hasAny ? (
        <p className="sg-lb__empty">Land within 25 m of the spot for a perfect 5,000.</p>
      ) : null}
    </>
  )
}

function HistoryPager({
  page,
  total,
  pageSize,
  loading,
  onPage,
}: {
  page: number
  total: number
  pageSize: number
  loading: boolean
  onPage: (next: number) => void
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const atStart = page <= 0
  const atEnd = page >= totalPages - 1
  const rangeStart = total === 0 ? 0 : page * pageSize + 1
  const rangeEnd = Math.min(total, (page + 1) * pageSize)

  if (total <= pageSize) return null

  return (
    <nav className="sg-lb__pager" aria-label="Match history pages">
      <button
        type="button"
        className="sg-lb__pager-btn"
        disabled={atStart || loading}
        onClick={() => onPage(page - 1)}
        aria-label="Previous page"
      >
        ←
      </button>
      <div className="sg-lb__pager-meta">
        <span className="sg-lb__pager-range">
          {rangeStart}–{rangeEnd} of {total}
        </span>
        <span className="sg-lb__pager-page">
          Page {page + 1} / {totalPages}
        </span>
      </div>
      <button
        type="button"
        className="sg-lb__pager-btn"
        disabled={atEnd || loading}
        onClick={() => onPage(page + 1)}
        aria-label="Next page"
      >
        →
      </button>
    </nav>
  )
}

function MatchHistoryList({
  matches,
  page,
  total,
  pageSize,
  loading,
  onPage,
}: {
  matches: DuelMatchView[]
  page: number
  total: number
  pageSize: number
  loading: boolean
  onPage: (next: number) => void
}) {
  if (total === 0 && !loading) {
    return (
      <div className="sg-lb__history-empty">
        <BoltIcon size={28} />
        <p>No duels in the books yet.</p>
        <span>Start a live lobby from Home and play all 5 rounds.</span>
      </div>
    )
  }

  return (
    <>
    <ul className="sg-lb__history-list">
      {loading && matches.length === 0 ? (
        <li className="sg-lb__history-loading">Loading matches…</li>
      ) : null}
      {matches.map((match) => (
        <li
          key={match.id}
          className={`sg-lb__match sg-lb__match--${match.outcome}`}
        >
          <div className="sg-lb__match-top">
            <span className="sg-lb__match-when">{formatDuelMatchWhen(match.completedAt)}</span>
            <span
              className={`sg-lb__match-badge sg-lb__match-badge--${match.outcome}`}
            >
              {match.outcome === 'win' ? 'Victory' : match.outcome === 'loss' ? 'Defeat' : 'Draw'}
            </span>
          </div>
          <div className="sg-lb__match-scoreboard">
            <div className="sg-lb__match-player sg-lb__match-player--you">
              <span className="sg-lb__match-label">You</span>
              <span className="sg-lb__match-pts">{match.scoreYou.toLocaleString()}</span>
            </div>
            <span className="sg-lb__match-vs">vs</span>
            <div className="sg-lb__match-player">
              <span className="sg-lb__match-label">{match.rivalName}</span>
              <span className="sg-lb__match-pts">{match.scoreRival.toLocaleString()}</span>
            </div>
          </div>
        </li>
      ))}
    </ul>
    <HistoryPager
      page={page}
      total={total}
      pageSize={pageSize}
      loading={loading}
      onPage={onPage}
    />
    </>
  )
}

export function SgGuessLeaderboardPanel({
  coupleId,
  slot,
  profile,
  onBack,
}: SgGuessLeaderboardPanelProps) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>(() =>
    mergeLeaderboard([], profile, slot),
  )
  const [matches, setMatches] = useState<DuelMatchView[]>([])
  const [historyPage, setHistoryPage] = useState(0)
  const [historyTotal, setHistoryTotal] = useState(0)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [loading, setLoading] = useState(Boolean(coupleId && isSupabaseConfigured))
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setHistoryPage(0)
  }, [coupleId])

  useEffect(() => {
    if (!coupleId || !isSupabaseConfigured) {
      setEntries(mergeLeaderboard([], profile, slot))
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)
    setError(null)

    void Promise.all([fetchCoupleLeaderboard(coupleId), fetchAllDuelMatchStats(coupleId)])
      .then(async ([rows, allStats]) => {
        await syncDuelBestsFromHistory(coupleId, slot, allStats)
        const syncedRows =
          slot && allStats.length
            ? await fetchCoupleLeaderboard(coupleId).catch(() => rows)
            : rows
        if (cancelled) return
        setEntries(mergeLeaderboard(syncedRows, profile, slot, allStats))
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Could not load leaderboard')
          setEntries(mergeLeaderboard([], profile, slot))
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [coupleId, profile.namePartner, profile.nameYou, slot])

  useEffect(() => {
    if (!coupleId || !isSupabaseConfigured) {
      setMatches([])
      setHistoryTotal(0)
      setHistoryLoading(false)
      return
    }

    let cancelled = false
    setHistoryLoading(true)

    void fetchDuelMatchHistoryPage(coupleId, historyPage, DUEL_HISTORY_PAGE_SIZE)
      .then((pageData) => {
        if (cancelled) return
        setHistoryTotal(pageData.total)
        setMatches(mapDuelMatchesForViewer(pageData.items, profile, slot))
      })
      .catch(() => {
        if (!cancelled) {
          setMatches([])
          setHistoryPage((p) => Math.max(0, p - 1))
        }
      })
      .finally(() => {
        if (!cancelled) setHistoryLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [coupleId, historyPage, profile.namePartner, profile.nameYou, slot])

  const handleHistoryPage = (next: number) => {
    const totalPages = Math.max(1, Math.ceil(historyTotal / DUEL_HISTORY_PAGE_SIZE))
    setHistoryPage(Math.max(0, Math.min(next, totalPages - 1)))
  }

  const classicRanking = useMemo(() => sortByClassic(entries), [entries])
  const duelRanking = useMemo(() => sortByDuel(entries), [entries])
  const perfectRanking = useMemo(() => sortByPerfect5000(entries), [entries])

  return (
    <div className="sg-home sg-home--leaderboard">
      <header className="sg-lb__head">
        {onBack ? (
          <button type="button" className="sg-home__back" onClick={onBack} aria-label="Back">
            <BackIcon size={18} />
          </button>
        ) : (
          <span className="sg-lb__head-spacer" aria-hidden />
        )}
        <div>
          <p className="sg-home__eyebrow">Singapore only</p>
          <h1 className="sg-lb__title">Leaderboard</h1>
        </div>
      </header>

      <div className="sg-lb__scroll">
        {!isSupabaseConfigured || !coupleId ? (
          <p className="sg-lb__hint">
            Sign in on the Us tab to sync scores and duel history with{' '}
            {profile.namePartner || 'your partner'}.
          </p>
        ) : null}

        {loading ? <p className="sg-lb__loading">Loading scores…</p> : null}
        {error ? (
          <div className="sg-home__notice" role="alert">
            {error}
          </div>
        ) : null}

        <section className="sg-lb__section sg-lb__section--classic" aria-labelledby="sg-lb-classic">
          <div className="sg-lb__section-head" id="sg-lb-classic">
            <span className="sg-lb__section-icon sg-lb__section-icon--classic">
              <DiceIcon size={18} />
            </span>
            <div>
              <h2 className="sg-lb__section-title">Classic</h2>
              <p className="sg-lb__section-desc">Best solo run — 5 rounds</p>
            </div>
          </div>
          <RankList entries={classicRanking} metric="classic" accentClass="sg-lb__score--green" />
        </section>

        <section className="sg-lb__section sg-lb__section--duel" aria-labelledby="sg-lb-duel">
          <div className="sg-lb__section-head" id="sg-lb-duel">
            <span className="sg-lb__section-icon sg-lb__section-icon--duel">
              <BoltIcon size={18} />
            </span>
            <div>
              <h2 className="sg-lb__section-title">Live 1v1</h2>
              <p className="sg-lb__section-desc">Match wins & highest duel totals</p>
            </div>
          </div>
          <RankList entries={duelRanking} metric="duel" accentClass="sg-lb__score--gold" />
        </section>

        <section className="sg-lb__section sg-lb__section--perfect" aria-labelledby="sg-lb-perfect">
          <div className="sg-lb__section-head" id="sg-lb-perfect">
            <span className="sg-lb__section-icon sg-lb__section-icon--perfect">
              <StarIcon size={18} />
            </span>
            <div>
              <h2 className="sg-lb__section-title">5,000 club</h2>
              <p className="sg-lb__section-desc">Classic + live 1v1 — bullseye rounds</p>
            </div>
          </div>
          <PerfectRankList entries={perfectRanking} />
        </section>

        <section className="sg-lb__section sg-lb__section--history" aria-labelledby="sg-lb-history">
          <div className="sg-lb__section-head sg-lb__section-head--history" id="sg-lb-history">
            <div>
              <h2 className="sg-lb__section-title">Match history</h2>
              <p className="sg-lb__section-desc">Recent live lobbies you finished</p>
            </div>
          </div>
          <MatchHistoryList
            matches={matches}
            page={historyPage}
            total={historyTotal}
            pageSize={DUEL_HISTORY_PAGE_SIZE}
            loading={historyLoading}
            onPage={handleHistoryPage}
          />
        </section>
      </div>
    </div>
  )
}