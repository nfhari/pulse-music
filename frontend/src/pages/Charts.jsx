import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Flame, Play, Sparkles, Star } from 'lucide-react'
import { api } from '../api'
import PlaylistCover, { coversOf } from '../components/PlaylistCover'
import SongList from '../components/SongList'
import { usePlayer } from '../context/PlayerContext'

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

function relative(iso) {
  if (!iso) return ''
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000)
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

// kind="top": most-played songs over the last 7 days. kind="recent": newest songs in the catalog.
export function useChart(kind, limit = 25) {
  const [entries, setEntries] = useState(null)
  useEffect(() => {
    const path = {
      top: `/api/charts/top?days=7&limit=${limit}`,
      recent: `/api/charts/recent?limit=${limit}`,
      rated: `/api/charts/top-rated?limit=${limit}`,
    }[kind]
    api(path).then(setEntries).catch(() => setEntries([]))
  }, [kind, limit])
  return entries
}

export function chartAside(kind, entries) {
  const bySong = new Map((entries ?? []).map((e) => [e.song.id, e]))
  if (kind === 'top') return (song) => plural(bySong.get(song.id)?.plays ?? 0, 'play')
  if (kind === 'rated') {
    return (song) => {
      const e = bySong.get(song.id)
      return e ? <span className="rated" title={plural(e.count, 'rating')}>★ {e.average.toFixed(1)} <small>({e.count})</small></span> : ''
    }
  }
  return (song) => relative(bySong.get(song.id)?.added_at)
}

const songsOf = (entries) => (entries ?? []).map((e) => e.song)

// The three charts as album-style cards for the Albums grid on Home.
export function chartCards({ top, rated, recent }) {
  const count = (entries, word) => plural(entries?.length ?? 0, word)
  return [
    { key: 'top', to: '/top', title: 'Top 25 this week', subtitle: top?.length ? count(top, 'song') : 'Play songs to fill it', covers: coversOf(songsOf(top)), badge: BADGE.top },
    { key: 'rated', to: '/top-rated', title: 'Top rated 20', subtitle: rated?.length ? count(rated, 'song') : 'Rate songs to fill it', covers: coversOf(songsOf(rated)), badge: BADGE.rated },
    { key: 'recent', to: '/recent', title: 'Recently added', subtitle: count(recent, 'song'), covers: coversOf(songsOf(recent)), badge: BADGE.recent },
  ]
}

const BADGE = { top: '🔥 TOP 25', rated: '⭐ TOP RATED', recent: '✨ NEW' }

const COPY = {
  top: {
    icon: Flame,
    title: 'Top 25',
    accent: 'this week',
    subtitle: 'The most-played songs over the last 7 days. A play counts after 30 seconds of listening.',
    empty: 'Nothing played this week yet. Play a few songs and they will show up here.',
  },
  rated: {
    icon: Star,
    title: 'Top',
    accent: 'rated',
    subtitle: 'The 20 highest-rated songs by average stars. Ties go to the song with more ratings.',
    empty: 'No ratings yet. Rate a song with the stars in the player and it will show up here.',
    limit: 20,
  },
  recent: {
    icon: Sparkles,
    title: 'Recently',
    accent: 'added',
    subtitle: 'The 25 newest songs in Pulse.',
    empty: 'No songs yet.',
  },
}

export default function Charts({ kind }) {
  const copy = COPY[kind]
  const entries = useChart(kind, copy.limit ?? 25)
  const { playQueue } = usePlayer()
  const Icon = copy.icon
  const songs = songsOf(entries)

  return (
    <>
      <div className="hero">
        <motion.div initial={{ scale: 0.8, rotate: -6 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring' }}>
          <PlaylistCover covers={coversOf(songs)} seed={kind} className="cover-big">
            <span className="cover-badge">{BADGE[kind]}</span>
          </PlaylistCover>
        </motion.div>
        <div>
          <div className="kicker" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <Icon size={14} /> {{ top: 'Chart', rated: 'Ratings', recent: 'New' }[kind]} · {plural(songs.length, 'song')}
          </div>
          <h1 className="page-title">
            {copy.title} <span className="gradient-text">{copy.accent}</span>
          </h1>
          <p className="subtitle">{copy.subtitle}</p>
          <motion.button className="btn" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => playQueue(songs)} disabled={!songs.length}>
            <Play size={18} fill="currentColor" /> Play all
          </motion.button>
        </div>
      </div>
      {entries === null ? (
        <div className="empty">Loading…</div>
      ) : songs.length ? (
        <SongList songs={songs} numbered={kind !== 'recent'} aside={chartAside(kind, entries)} />
      ) : (
        <div className="empty">{copy.empty}</div>
      )}
    </>
  )
}
