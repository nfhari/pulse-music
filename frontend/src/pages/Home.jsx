import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Play } from 'lucide-react'
import { api } from '../api'
import AlbumGrid from '../components/AlbumGrid'
import { chartCards, useChart } from './Charts'
import SongList from '../components/SongList'
import { useAuth } from '../context/AuthContext'
import { usePlayer } from '../context/PlayerContext'

function greeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

export default function Home() {
  const { user } = useAuth()
  const { playQueue } = usePlayer()
  const [albums, setAlbums] = useState([])
  const [songs, setSongs] = useState([])
  const [error, setError] = useState('')
  const top = useChart('top', 25)
  const rated = useChart('rated', 20)
  const recent = useChart('recent', 25)

  useEffect(() => {
    Promise.all([api('/api/albums'), api('/api/songs?limit=200')])
      .then(([a, s]) => {
        setAlbums(a)
        setSongs(s)
      })
      .catch(() => setError('Could not reach the music server. Is the API running?'))
  }, [])

  return (
    <>
      <h1 className="page-title">
        {greeting()}
        {user ? ', ' : ''}
        <span className="gradient-text">{user?.display_name ?? ''}</span>
      </h1>
      <p className="subtitle">Telugu hits from 1990 to today. Pick a song and press play.</p>
      {error && <div className="error">{error}</div>}

      <motion.button
        className="btn"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => playQueue([...songs].sort(() => Math.random() - 0.5))}
        disabled={!songs.length}
      >
        <Play size={18} fill="currentColor" /> Shuffle everything
      </motion.button>

      <h2 className="section-title">Albums</h2>
      <AlbumGrid albums={albums} lists={chartCards({ top, rated, recent })} />

      <h2 className="section-title">All songs</h2>
      <SongList songs={songs} />

      <p className="credit mobile-credit">
        Film posters from <a href="https://www.themoviedb.org" target="_blank" rel="noreferrer">TMDB</a>. This product uses the
        TMDB API but is not endorsed or certified by TMDB.
      </p>
    </>
  )
}
