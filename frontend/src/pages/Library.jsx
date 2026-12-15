import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { ListMusic, Plus } from 'lucide-react'
import { Link, Navigate } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../context/AuthContext'

const COLORS = ['#ff3cac', '#784ba0', '#2b86c5', '#ffb800', '#00d4a6', '#ff6b3d']

export default function Library() {
  const { token } = useAuth()
  const [playlists, setPlaylists] = useState([])
  const [name, setName] = useState('')

  useEffect(() => {
    if (token) api('/api/playlists', { token }).then(setPlaylists).catch(() => {})
  }, [token])

  if (!token) return <Navigate to="/login" replace state={{ from: '/library' }} />

  const create = async (e) => {
    e.preventDefault()
    if (!name.trim()) return
    const pl = await api('/api/playlists', { method: 'POST', body: { name }, token })
    setPlaylists((ps) => [{ id: pl.id, name: pl.name, song_count: 0 }, ...ps])
    setName('')
  }

  return (
    <>
      <h1 className="page-title">Your <span className="gradient-text">Library</span></h1>
      <p className="subtitle">Your saved playlists for every mood of the day.</p>

      <form onSubmit={create} style={{ display: 'flex', gap: 10, maxWidth: 480, marginBottom: 28 }}>
        <div className="field" style={{ flex: 1, margin: 0 }}>
          <input placeholder="Name a new playlist, e.g. Morning run" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <button className="btn" type="submit"><Plus size={18} /> Create</button>
      </form>

      {!playlists.length && <div className="empty">No playlists yet. Create one, then add songs with the ＋ button.</div>}

      <div className="grid">
        {playlists.map((p, i) => (
          <motion.div
            key={p.id}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * 0.05 }}
            whileHover={{ y: -6 }}
          >
            <Link to={`/playlist/${p.id}`} className="album-card">
              <div className="cover" style={{ background: `linear-gradient(135deg, ${COLORS[i % COLORS.length]}, #1a0b3d 120%)` }}>
                <ListMusic size={48} />
              </div>
              <h3>{p.name}</h3>
              <p>{p.song_count} {p.song_count === 1 ? 'song' : 'songs'}</p>
            </Link>
          </motion.div>
        ))}
      </div>
    </>
  )
}
