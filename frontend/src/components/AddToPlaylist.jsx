import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Plus } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../context/AuthContext'

export default function AddToPlaylist({ song, onClose }) {
  const { token } = useAuth()
  const navigate = useNavigate()
  const [playlists, setPlaylists] = useState(null)
  const [name, setName] = useState('')
  const [done, setDone] = useState(null)

  useEffect(() => {
    if (!token) return
    api('/api/playlists', { token }).then(setPlaylists).catch(() => setPlaylists([]))
  }, [token])

  const add = async (playlistId) => {
    await api(`/api/playlists/${playlistId}/songs`, { method: 'POST', body: { song_id: song.id }, token })
    setDone(playlistId)
    setTimeout(onClose, 600)
  }

  const create = async (e) => {
    e.preventDefault()
    if (!name.trim()) return
    const pl = await api('/api/playlists', { method: 'POST', body: { name }, token })
    await add(pl.id)
  }

  return (
    <AnimatePresence>
      <motion.div
        className="modal-backdrop"
        style={backdrop}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      >
        <motion.div
          className="auth-card"
          style={{ margin: 0, width: 'min(380px, 92vw)' }}
          initial={{ scale: 0.85, y: 30 }}
          animate={{ scale: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 300, damping: 22 }}
          onClick={(e) => e.stopPropagation()}
        >
          <h2 style={{ marginTop: 0 }}>Add “{song.title}”</h2>
          {!token ? (
            <>
              <p className="subtitle">Sign in to save songs to your playlists.</p>
              <button className="btn" onClick={() => navigate('/login')}>Sign in</button>
            </>
          ) : (
            <>
              <div className="song-list" style={{ marginBottom: 16 }}>
                {playlists === null && <div className="meta">Loading…</div>}
                {playlists?.map((p) => (
                  <button key={p.id} className="song-row" style={{ gridTemplateColumns: '1fr auto' }} onClick={() => add(p.id)}>
                    <span style={{ textAlign: 'left' }}>{p.name}</span>
                    {done === p.id ? <Check size={18} color="var(--lime)" /> : <span className="meta">{p.song_count}</span>}
                  </button>
                ))}
              </div>
              <form onSubmit={create} style={{ display: 'flex', gap: 8 }}>
                <div className="field" style={{ flex: 1, margin: 0 }}>
                  <input placeholder="New playlist name" value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <button className="btn" type="submit" aria-label="Create playlist"><Plus size={18} /></button>
              </form>
            </>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}

const backdrop = {
  position: 'fixed', inset: 0, zIndex: 50, display: 'grid', placeItems: 'center',
  background: 'rgba(5, 0, 20, 0.6)', backdropFilter: 'blur(6px)',
}
