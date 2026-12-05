import { BackIcon, BoltIcon, CalendarIcon, DiceIcon, PlayIcon, StarIcon } from '../Icons'

type SgGuessHomeMenuProps = {
  onBack: () => void
  bestScore: number
  partnerName: string
  hasApiKey: boolean
  loadError: string | null
  duelError: string | null
  duelEnabled: boolean
  duelBusy: boolean
  openLobby: boolean
  inDuel: boolean
  onPlayClassic: () => void
  onCreateLobby: () => void
  onJoinLobby: () => void
}

export function SgGuessHomeMenu({
  onBack,
  bestScore,
  partnerName,
  hasApiKey,
  loadError,
  duelError,
  duelEnabled,
  duelBusy,
  openLobby,
  inDuel,
  onPlayClassic,
  onCreateLobby,
  onJoinLobby,
}: SgGuessHomeMenuProps) {
  return (
    <div className="sg-home">
      <div className="sg-home__blob sg-home__blob--a" aria-hidden />
      <div className="sg-home__hero">
        <img
          className="sg-home__hero-art"
          src="/sg-guess-menu-reference.png"
          alt=""
          aria-hidden
        />
        <div className="sg-home__hero-mask" aria-hidden />
        <button type="button" className="sg-home__back" onClick={onBack} aria-label="Back">
          <BackIcon size={18} />
        </button>
        <div className="sg-home__hero-copy">
          <p className="sg-home__eyebrow">Singapore only</p>
          <h1 className="sg-home__title">
            <span className="sg-home__pin" aria-hidden>
              📍
            </span>
            SG Guess
          </h1>
          <p className="sg-home__tagline">Guess the location, explore Singapore</p>
        </div>
      </div>

      <div className="sg-home__scroll">
        <article className="sg-home__card sg-home__card--explore">
          <div className="sg-home__card-grid">
            <div>
              <h2 className="sg-home__card-title">Explore real Street View across Singapore!</h2>
              <p className="sg-home__card-body">
                Look around, guess the location, and drop your pin on the map.
              </p>
            </div>
            <div className="sg-home__polaroid" aria-hidden>
              <div className="sg-home__polaroid-img" />
              <span className="sg-home__polaroid-pin">📍</span>
            </div>
          </div>
          <ul className="sg-home__stats">
            <li>
              <DiceIcon size={16} />
              <span>5 rounds</span>
            </li>
            <li>
              <CalendarIcon size={16} />
              <span>3 min each</span>
            </li>
            <li>
              <StarIcon size={16} />
              <span>0 – 5,000 pts</span>
            </li>
          </ul>
        </article>

        {duelEnabled ? (
          <article className="sg-home__card sg-home__card--duel">
            <div className="sg-home__card-grid">
              <div>
                <h2 className="sg-home__card-title sg-home__card-title--duel">
                  <BoltIcon size={18} />
                  Live 1v1 Duel
                </h2>
                <p className="sg-home__card-body">
                  Same Street View, same timer — you and {partnerName} guess together in real time.
                </p>
              </div>
              <div className="sg-home__vs" aria-hidden>
                <span className="sg-home__vs-pin sg-home__vs-pin--a">👤</span>
                <span className="sg-home__vs-badge">VS</span>
                <span className="sg-home__vs-pin sg-home__vs-pin--b">👤</span>
              </div>
            </div>
            {openLobby && !inDuel ? (
              <button
                type="button"
                className="sg-home__btn sg-home__btn--duel"
                disabled={duelBusy || !hasApiKey}
                onClick={onJoinLobby}
              >
                Join live lobby
              </button>
            ) : (
              <button
                type="button"
                className="sg-home__btn sg-home__btn--duel"
                disabled={duelBusy || !hasApiKey}
                onClick={onCreateLobby}
              >
                {openLobby ? 'Re-open duel lobby' : 'Create live lobby'}
              </button>
            )}
          </article>
        ) : (
          <p className="sg-home__hint">
            Live duel needs Supabase + both of you signed in on the Us tab.
          </p>
        )}

        {!hasApiKey ? (
          <div className="sg-home__notice" role="alert">
            <strong>Google Maps API key required</strong>
            <p>
              Add <code>VITE_GOOGLE_MAPS_API_KEY</code> to your <code>.env</code> and enable the Maps
              JavaScript API.
            </p>
          </div>
        ) : null}

        {loadError ? (
          <div className="sg-home__notice" role="alert">
            {loadError}
          </div>
        ) : null}
        {duelError ? (
          <div className="sg-home__notice" role="alert">
            {duelError}
          </div>
        ) : null}

        <button
          type="button"
          className="sg-home__btn sg-home__btn--classic"
          disabled={!hasApiKey}
          onClick={onPlayClassic}
        >
          <PlayIcon size={18} />
          Play Classic Game
        </button>

        {bestScore > 0 ? (
          <p className="sg-home__best">
            <span className="sg-home__wreath" aria-hidden>
              🌿
            </span>
            Personal best: {bestScore.toLocaleString()} pts
            <span className="sg-home__wreath sg-home__wreath--r" aria-hidden>
              🌿
            </span>
          </p>
        ) : null}
      </div>
    </div>
  )
}