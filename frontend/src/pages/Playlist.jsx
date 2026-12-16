import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Check, Pencil, Play, Plus, Search, Trash2 } from 'lucide-react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import Cover from '../components/Cover'
import PlaylistCover, { coversOf } from '../components/PlaylistCover'
import SongList from '../components/SongList'
import { useAuth } from '../context/AuthContext'
import { usePlayer } from '../context/PlayerContext'

// Search the catalog and add songs to this list without leaving the page.
function AddSongs({ playlist, onAdd }) {
  const [q, setQ] = useState('')
  const [results, setResults] = useState([])
  const inList = new Set(playlist.songs.map((s) => s.id))

  useEffect(() => {
    const term = q.trim()
    if (!term) return setResults([])
    const t = setTimeout(() => {
      api(`/api/search?q=${encodeURIComponent(term)}`).then((r) => setResults(r.songs.slice(0, 8))).catch(() => {})
    }, 250)
    return () => clearTimeout(t)
  }, [q])

  return (
    <section className="add-songs">
      <h2 className="section-title">Add songs</h2>
      <div className="search-box small">
        <Search size={18} />
        <input placeholder="Search a song, film, composer or year" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {results.map((song) => {
        const added = inList.has(song.id)
        return (
          <div key={song.id} className="add-row">
            <Cover album={song.album} className="thumb" />
            <div style={{ minWidth: 0 }}>
              <div className="title">{song.title}</div>
              <div className="meta">{song.album?.title} · {song.album?.release_year}</div>
            </div>
            <button className={`btn small ${added ? 'ghost' : ''}`} disabled={added} onClick={() => onAdd(song)}>
              {added ? <><Check size={16} /> Added</> : <><Plus size={16} /> Add</>}
            </button>
          </div>
        )
      })}
      {q.trim() && !results.length && <div className="meta">No songs match “{q}”.</div>}
    </section>
  )
}

export default function Playlist() {
  const { id } = useParams()
  const { token } = useAuth()
  const { playQueue } = usePlayer()
  const navigate = useNavigate()
  const location = useLocation()
  const [playlist, setPlaylist] = useState(null)
  const [error, setError] = useState('')
  const [renaming, setRenaming] = useState(null)

  useEffect(() => {
    if (token) api(`/api/playlists/${id}`, { token }).then(setPlaylist).catch((e) => setError(e.message))
  }, [id, token])

  if (!token) return <Navigate to="/login" replace />
  if (error) return <div className="empty">{error}</div>
  if (!playlist) return <div className="empty">Loading…</div>

  const add = async (song) => {
    setPlaylist(await api(`/api/playlists/${id}/songs`, { method: 'POST', body: { song_id: song.id }, token }))
  }
  const remove = async (song) => {
    setPlaylist(await api(`/api/playlists/${id}/songs/${song.id}`, { method: 'DELETE', token }))
  }
  const rename = async (e) => {
    e.preventDefault()
    if (renaming?.trim()) setPlaylist(await api(`/api/playlists/${id}`, { method: 'PATCH', body: { name: renaming }, token }))
    setRenaming(null)
  }
  const destroy = async () => {
    if (!window.confirm(`Delete “${playlist.name}”?`)) return
    await api(`/api/playlists/${id}`, { method: 'DELETE', token })
    navigate('/library')
  }

  const count = playlist.songs.length
  const films = coversOf(playlist.songs).length

  return (
    <>
      <div className="hero">
        <motion.div initial={{ scale: 0.8, rotate: -6 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring' }}>
          <PlaylistCover covers={coversOf(playlist.songs)} seed={`list-${playlist.id}`} className="cover-big" />
        </motion.div>
        <div>
          <div className="kicker">Your list</div>
          {renaming === null ? (
            <h1 className="page-title gradient-text">
              {playlist.name}
              <button className="icon-btn rename" onClick={() => setRenaming(playlist.name)} aria-label="Rename list"><Pencil size={18} /></button>
            </h1>
          ) : (
            <form onSubmit={rename} className="rename-form">
              <input autoFocus value={renaming} onChange={(e) => setRenaming(e.target.value)} onBlur={rename} maxLength={120} />
            </form>
          )}
          <p className="subtitle">
            {count} {count === 1 ? 'song' : 'songs'}{films ? ` from ${films} ${films === 1 ? 'film' : 'films'}` : ''}
          </p>
          <div style={{ display: 'flex', gap: 12 }}>
            <motion.button className="btn" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => playQueue(playlist.songs)} disabled={!count}>
              <Play size={18} fill="currentColor" /> Play
            </motion.button>
            <button className="btn ghost" onClick={destroy}><Trash2 size={18} /> Delete</button>
          </div>
        </div>
      </div>

      {count ? <SongList songs={playlist.songs} onRemove={remove} /> : (
        <div className="empty">{location.state?.justCreated ? 'Your list is ready.' : 'This list is empty.'} Search below to add songs, or use ＋ on any song.</div>
      )}
      <AddSongs playlist={playlist} onAdd={add} />
    </>
  )
}
