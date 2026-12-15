import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Play, Trash2 } from 'lucide-react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import SongList from '../components/SongList'
import { useAuth } from '../context/AuthContext'
import { usePlayer } from '../context/PlayerContext'

export default function Playlist() {
  const { id } = useParams()
  const { token } = useAuth()
  const { playQueue } = usePlayer()
  const navigate = useNavigate()
  const [playlist, setPlaylist] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (token) api(`/api/playlists/${id}`, { token }).then(setPlaylist).catch((e) => setError(e.message))
  }, [id, token])

  if (!token) return <Navigate to="/login" replace />
  if (error) return <div className="empty">{error}</div>
  if (!playlist) return <div className="empty">Loading…</div>

  const remove = async (song) => {
    setPlaylist(await api(`/api/playlists/${id}/songs/${song.id}`, { method: 'DELETE', token }))
  }

  const destroy = async () => {
    if (!window.confirm(`Delete “${playlist.name}”?`)) return
    await api(`/api/playlists/${id}`, { method: 'DELETE', token })
    navigate('/library')
  }

  return (
    <>
      <div className="kicker" style={{ color: 'var(--muted)' }}>PLAYLIST</div>
      <h1 className="page-title gradient-text">{playlist.name}</h1>
      <p className="subtitle">{playlist.songs.length} songs</p>
      <div style={{ display: 'flex', gap: 12, marginBottom: 24 }}>
        <motion.button
          className="btn"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => playQueue(playlist.songs)}
          disabled={!playlist.songs.length}
        >
          <Play size={18} fill="currentColor" /> Play
        </motion.button>
        <button className="btn ghost" onClick={destroy}><Trash2 size={18} /> Delete</button>
      </div>
      <SongList songs={playlist.songs} onRemove={remove} />
    </>
  )
}
