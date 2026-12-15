import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Play } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { api } from '../api'
import Cover from '../components/Cover'
import SongList from '../components/SongList'
import { usePlayer } from '../context/PlayerContext'

export default function Album() {
  const { id } = useParams()
  const { playQueue } = usePlayer()
  const [album, setAlbum] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api(`/api/albums/${id}`).then(setAlbum).catch((e) => setError(e.message))
  }, [id])

  if (error) return <div className="empty">{error}</div>
  if (!album) return <div className="empty">Loading…</div>

  // Album songs come without the nested album, so attach it for the player.
  const brief = {
    id: album.id, title: album.title, color: album.color, cover_url: album.cover_url,
    release_year: album.release_year, language: album.language, artist: album.artist,
  }
  const songs = album.songs.map((s) => ({ ...s, album: brief }))

  return (
    <>
      <div className="hero">
        <motion.div initial={{ scale: 0.8, rotate: -6 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring' }}>
          <Cover album={album} className="cover-big" />
        </motion.div>
        <div>
          <div className="kicker">{album.language} film · {album.release_year} · music by {album.artist.name}</div>
          <h1 className="page-title">{album.title}</h1>
          <p className="subtitle">{album.artist.name} · {songs.length} songs</p>
          <motion.button className="btn" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => playQueue(songs)}>
            <Play size={18} fill="currentColor" /> Play
          </motion.button>
        </div>
      </div>
      <SongList songs={songs} showAlbum={false} />
    </>
  )
}
