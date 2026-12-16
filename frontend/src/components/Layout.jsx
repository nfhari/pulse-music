import { AnimatePresence, motion } from 'framer-motion'
import { Flame, Home, Library, LogIn, LogOut, Search, Sparkles, Star } from 'lucide-react'
import { NavLink, useLocation, useOutlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { usePlayer } from '../context/PlayerContext'
import NowPlaying from './NowPlaying'

const links = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/top', label: 'Top 25', icon: Flame },
  { to: '/top-rated', label: 'Top rated', icon: Star },
  { to: '/recent', label: 'New', icon: Sparkles },
  { to: '/library', label: 'Your Library', icon: Library },
]

export default function Layout() {
  const { user, signOut } = useAuth()
  const location = useLocation()
  const outlet = useOutlet()
  const { current, expanded } = usePlayer()

  return (
    <div className={`app ${current && expanded ? 'with-player' : ''}`}>
      <aside className="sidebar">
        <div className="logo">pulse</div>
        {links.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className="nav-link">
            <Icon size={20} /> {label}
          </NavLink>
        ))}
        <div className="sidebar-footer">
          <p className="credit">
            Film posters from <a href="https://www.themoviedb.org" target="_blank" rel="noreferrer">TMDB</a>. This product uses the
            TMDB API but is not endorsed or certified by TMDB.
          </p>
          {user ? (
            <button className="nav-link" onClick={signOut} style={{ padding: '12px 0' }}>
              <LogOut size={18} /> Sign out {user.display_name}
            </button>
          ) : (
            <NavLink to="/login" className="nav-link" style={{ padding: '12px 0' }}>
              <LogIn size={18} /> Sign in
            </NavLink>
          )}
        </div>
      </aside>

      <main className="main">
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25 }}
          >
            {outlet}
          </motion.div>
        </AnimatePresence>
      </main>

      <NowPlaying />

      <nav className="bottom-nav">
        {links.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end}>
            <Icon size={22} /> {label.replace('Your ', '')}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
