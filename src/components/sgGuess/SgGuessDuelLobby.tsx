import { BoltIcon } from '../Icons'
import type { MemberSlot } from '../../lib/coupleSlot'
import {
  duelMyReady,
  duelPartnerReady,
  duelPlayerName,
  type SgGuessDuelRow,
} from '../../lib/sgGuessDuel'

interface SgGuessDuelLobbyProps {
  duel: SgGuessDuelRow
  slot: MemberSlot
  profile: { nameYou: string; namePartner: string }
  isHost: boolean
  duelBusy: boolean
  hasApiKey: boolean
  starting: boolean
  onToggleReady: (ready: boolean) => void
  onStart: () => void
  onLeave: () => void
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[1][0]).toUpperCase()
}

function partnerSlot(mySlot: MemberSlot): MemberSlot {
  return mySlot === 'a' ? 'b' : 'a'
}

export function SgGuessDuelLobby({
  duel,
  slot,
  profile,
  isHost,
  duelBusy,
  hasApiKey,
  starting,
  onToggleReady,
  onStart,
  onLeave,
}: SgGuessDuelLobbyProps) {
  const myReady = duelMyReady(duel, slot)
  const partnerReady = duelPartnerReady(duel, slot)
  const bothReady = myReady && partnerReady
  const myName = duelPlayerName(slot, profile, slot)
  const otherSlot = partnerSlot(slot)
  const partnerName = duelPlayerName(otherSlot, profile, slot)
  const partnerIsHost = duel.host_slot === otherSlot

  const startBlockedReason = !hasApiKey
    ? 'Google Maps API key required'
    : !myReady
      ? 'Tap ready to lock in'
      : !partnerReady
        ? `Waiting for ${partnerName}`
        : null

  return (
    <section className="sg-duel-lobby" aria-labelledby="sg-duel-lobby-title">
      <div className="sg-duel-lobby__glow" aria-hidden />
      <div className="sg-duel-lobby__glow sg-duel-lobby__glow--cool" aria-hidden />

      <header className="sg-duel-lobby__head">
        <div className="sg-duel-lobby__title-row">
          <span className="sg-duel-lobby__title-icon" aria-hidden>
            <BoltIcon size={20} />
          </span>
          <div>
            <p className="sg-duel-lobby__kicker">Live 1v1</p>
            <h2 id="sg-duel-lobby-title" className="sg-duel-lobby__title">
              Duel lobby
            </h2>
          </div>
        </div>
        <p className="sg-duel-lobby__tagline">
          {bothReady
            ? isHost
              ? 'Everyone’s ready — start when you are.'
              : `${partnerName} can start the match.`
            : 'Same Street View · same timer · five rounds.'}
        </p>
      </header>

      <div className={`sg-duel-lobby__arena${bothReady ? ' is-live' : ''}`}>
        <PlayerCard
          name={myName}
          initials={initials(myName)}
          ready={myReady}
          isHost={isHost}
          side="you"
        />
        <div className="sg-duel-lobby__vs-wrap" aria-hidden>
          <span className="sg-duel-lobby__vs-ring" />
          <span className="sg-duel-lobby__vs">VS</span>
        </div>
        <PlayerCard
          name={partnerName}
          initials={initials(partnerName)}
          ready={partnerReady}
          isHost={partnerIsHost}
          side="partner"
        />
      </div>

      <ul className="sg-duel-lobby__chips" aria-label="Match format">
        <li>5 rounds</li>
        <li>3 min each</li>
        <li>0–5,000 pts</li>
      </ul>

      <div className="sg-duel-lobby__actions">
        <button
          type="button"
          className={`sg-guess__btn sg-duel-lobby__ready${myReady ? ' is-on' : ''}`}
          disabled={duelBusy}
          onClick={() => onToggleReady(!myReady)}
        >
          {myReady ? "Ready — tap to stand down" : "I'm ready"}
        </button>

        {isHost ? (
          <button
            type="button"
            className={`sg-guess__btn sg-duel-lobby__start${bothReady ? ' is-armed' : ''}`}
            disabled={Boolean(startBlockedReason) || starting || duelBusy}
            onClick={onStart}
          >
            {starting ? 'Loading maps…' : 'Start duel'}
          </button>
        ) : (
          <p className="sg-duel-lobby__guest-hint">
            {bothReady ? 'Locked in. Host will start the duel.' : `Waiting for ${partnerName}…`}
          </p>
        )}

        {isHost && startBlockedReason ? (
          <p className="sg-duel-lobby__blocker" role="status">
            {starting ? 'Loading Google Maps…' : startBlockedReason}
          </p>
        ) : null}

        <button type="button" className="sg-guess__btn sg-guess__btn--ghost sg-duel-lobby__leave" onClick={onLeave}>
          Leave lobby
        </button>
      </div>
    </section>
  )
}

function PlayerCard({
  name,
  initials,
  ready,
  isHost,
  side,
}: {
  name: string
  initials: string
  ready: boolean
  isHost: boolean
  side: 'you' | 'partner'
}) {
  return (
    <article
      className={`sg-duel-lobby__player sg-duel-lobby__player--${side}${ready ? ' is-ready' : ''}`}
    >
      <div className="sg-duel-lobby__avatar-wrap">
        <div className="sg-duel-lobby__avatar" aria-hidden>
          {initials}
        </div>
        {isHost ? <span className="sg-duel-lobby__host-badge">Host</span> : null}
      </div>
      <p className="sg-duel-lobby__name">{name}</p>
      <span className={`sg-duel-lobby__pill${ready ? ' is-ready' : ''}`}>
        {ready ? 'Ready' : 'Waiting'}
      </span>
    </article>
  )
}