import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Plus } from 'lucide-react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { api } from '../api'
import PlaylistCover from '../components/PlaylistCover'
import { useAuth } from '../context/AuthContext'

export default function Library() {
  const { token } = useAuth()
  const navigate = useNavigate()
  const [playlists, setPlaylists] = useState(null)
  const [name, setName] = useState('')

  useEffect(() => {
    if (token) api('/api/playlists', { token }).then(setPlaylists).catch(() => setPlaylists([]))
  }, [token])

  if (!token) return <Navigate to="/login" replace state={{ from: '/library' }} />

  // Create the list, then open it straight away so songs can be added.
  const create = async (e) => {
    e.preventDefault()
    if (!name.trim()) return
    const pl = await api('/api/playlists', { method: 'POST', body: { name }, token })
    navigate(`/playlist/${pl.id}`, { state: { justCreated: true } })
  }

  return (
    <>
      <h1 className="page-title">Your <span className="gradient-text">Library</span></h1>
      <p className="subtitle">Make your own albums: name a list, then fill it with songs from anywhere in Pulse.</p>

      <form onSubmit={create} style={{ display: 'flex', gap: 10, maxWidth: 480, marginBottom: 28 }}>
        <div className="field" style={{ flex: 1, margin: 0 }}>
          <input placeholder="Name a new list, e.g. Morning run" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <button className="btn" type="submit"><Plus size={18} /> Create</button>
      </form>

      {playlists && !playlists.length && <div className="empty">No lists yet. Create one, then add songs to it.</div>}

      <div className="grid">
        {(playlists ?? []).map((p, i) => (
          <motion.div
            key={p.id}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * 0.05 }}
            whileHover={{ y: -6 }}
          >
            <Link to={`/playlist/${p.id}`} className="album-card">
              <PlaylistCover covers={p.covers} seed={`list-${p.id}`} />
              <h3>{p.name}</h3>
              <p>Your list · {p.song_count} {p.song_count === 1 ? 'song' : 'songs'}</p>
            </Link>
          </motion.div>
        ))}
      </div>
    </>
  )
}
