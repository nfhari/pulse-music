import { useState } from 'react'
import { motion } from 'framer-motion'
import { ListPlus, Play, X } from 'lucide-react'
import { formatTime } from '../api'
import { usePlayer } from '../context/PlayerContext'
import AddToPlaylist from './AddToPlaylist'
import Cover from './Cover'

export function Equalizer() {
  return (
    <span className="eq" aria-label="Now playing">
      <span />
      <span />
      <span />
    </span>
  )
}

// numbered: show a rank (1, 2, 3...) before each song. aside(song, i): text for the right-hand
// column instead of the length / year (e.g. "12 plays").
export default function SongList({ songs, onRemove, showAlbum = true, numbered = false, aside }) {
  const { current, isPlaying, playQueue } = usePlayer()
  const [adding, setAdding] = useState(null)

  if (!songs.length) return <div className="empty">No songs here yet.</div>

  return (
    <div className="song-list">
      {songs.map((song, i) => {
        const active = current?.id === song.id
        return (
          <motion.div
            key={song.id}
            className={`song-row ${active ? 'playing' : ''} ${numbered ? 'numbered' : ''}`}
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: Math.min(i * 0.03, 0.4) }}
            onDoubleClick={() => playQueue(songs, i)}
          >
            <button className="icon-btn" onClick={() => playQueue(songs, i)} aria-label={`Play ${song.title}`}>
              {active && isPlaying ? <Equalizer /> : <Play size={16} />}
            </button>
            {numbered && <span className={`rank ${i < 3 ? 'top' : ''}`}>{i + 1}</span>}
            <Cover album={song.album} className="thumb" />
            <div style={{ minWidth: 0 }}>
              <div className="title" style={{ color: active ? 'var(--pink)' : undefined }}>
                {song.title}
              </div>
              <div className="meta">
                {song.album?.artist?.name}
                {showAlbum && song.album ? ` · ${song.album.title}` : ''}
              </div>
            </div>
            <span className="time">
              {aside ? aside(song, i) : song.duration_seconds ? formatTime(song.duration_seconds) : song.album?.release_year ?? ''}
            </span>
            {onRemove ? (
              <button className="icon-btn" onClick={() => onRemove(song)} aria-label={`Remove ${song.title}`}>
                <X size={18} />
              </button>
            ) : (
              <button className="icon-btn" onClick={() => setAdding(song)} aria-label={`Add ${song.title} to playlist`}>
                <ListPlus size={18} />
              </button>
            )}
          </motion.div>
        )
      })}
      {adding && <AddToPlaylist song={adding} onClose={() => setAdding(null)} />}
    </div>
  )
}
