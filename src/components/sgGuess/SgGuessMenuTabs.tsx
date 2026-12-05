import { HomeIcon, LeaderboardIcon } from '../Icons'

export type SgGuessMenuTab = 'home' | 'leaderboard'

type SgGuessMenuTabsProps = {
  active: SgGuessMenuTab
  onChange: (tab: SgGuessMenuTab) => void
}

export function SgGuessMenuTabs({ active, onChange }: SgGuessMenuTabsProps) {
  return (
    <nav className="sg-home__tabs" aria-label="SG Guess menu">
      <button
        type="button"
        className={`sg-home__tab${active === 'home' ? ' sg-home__tab--active' : ''}`}
        onClick={() => onChange('home')}
      >
        <HomeIcon size={20} />
        Home
      </button>
      <button
        type="button"
        className={`sg-home__tab${active === 'leaderboard' ? ' sg-home__tab--active' : ''}`}
        onClick={() => onChange('leaderboard')}
      >
        <LeaderboardIcon size={20} />
        Leaderboard
      </button>
    </nav>
  )
}