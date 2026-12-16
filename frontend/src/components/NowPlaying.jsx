import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ChevronDown, ChevronUp, Disc3, Pause, Play, Repeat, Shuffle, SkipBack, SkipForward, Volume2, VolumeX,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { api, formatTime } from '../api'
import { usePlayer } from '../context/PlayerContext'
import { Equalizer } from './SongList'
import RateSong from './Stars'
import Visualizer from './Visualizer'
import { artStyle, initials } from './Cover'

// Round album artwork (the album name is the image) with a music-reactive ring around it.
function AlbumArt({ album, playing }) {
  const color = album?.color ?? '#ff3cac'
  return (
    <div className="np-art-wrap">
      <Visualizer mode="ring" color={color} className="np-ring" />
      <motion.div
        key={album?.id}
        className="np-art"
        initial={{ scale: 0.8, rotate: -8, opacity: 0 }}
        animate={{ scale: playing ? 1 : 0.94, rotate: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 160, damping: 16 }}
        style={
          album?.cover_url
            ? artStyle(album, 'center 22%')
            : { background: `linear-gradient(140deg, ${color} 0%, #2b0a5c 75%, #0d0221 100%)` }
        }
      >
        {!album?.cover_url && (
          <>
            <span className="np-art-blob" style={{ background: color }} />
            <span className="np-art-ring" />
            <div className="np-art-text">
              <small>{album?.artist?.name}</small>
              <strong>{album?.title}</strong>
              {album?.release_year && <small>{album.release_year}</small>}
            </div>
          </>
        )}
      </motion.div>
    </div>
  )
}

function ArtistCard({ artist, currentAlbumId, onOpenAlbum }) {
  const [info, setInfo] = useState(null)
  useEffect(() => {
    if (!artist?.id) return
    let alive = true
    api(`/api/artists/${artist.id}`).then((d) => alive && setInfo(d)).catch(() => {})
    return () => {
      alive = false
    }
  }, [artist?.id])

  const initials = (artist?.name ?? '?').split(' ').map((w) => w[0]).join('').slice(0, 2)
  return (
    <section className="np-card">
      <h3>About the artist</h3>
      <div className="np-artist">
        <div className="np-avatar">{initials}</div>
        <div>
          <div className="np-artist-name">{artist?.name}</div>
          {info && (
            <div className="meta">
              {info.albums.length} {info.albums.length === 1 ? 'album' : 'albums'} · {info.song_count} songs
            </div>
          )}
        </div>
      </div>
      {info?.genres?.length > 0 && (
        <div className="chips" style={{ margin: '14px 0 0' }}>
          {info.genres.map((g) => <span key={g} className="chip">{g}</span>)}
        </div>
      )}
      {info?.albums?.length > 0 && (
        <div className="np-discography">
          {info.albums.map((a) => (
            <button key={a.id} className={`np-disc ${a.id === currentAlbumId ? 'current' : ''}`} onClick={() => onOpenAlbum(a.id)}>
              <span className="np-disc-cover" style={artStyle(a)}>
                {!a.cover_url && <Disc3 size={18} />}
              </span>
              <span>
                <span className="np-disc-title">{a.title}</span>
                <span className="meta">{a.release_year}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  )
}

function Controls({ p, big }) {
  const size = big ? 26 : 20
  return (
    <div className={`fp-controls ${big ? 'big' : ''}`}>
      {big && (
        <button className={`icon-btn ${p.shuffle ? 'active' : ''}`} onClick={p.toggleShuffle} aria-label="Shuffle" aria-pressed={p.shuffle}>
          <Shuffle size={18} />
        </button>
      )}
      <motion.button whileTap={{ scale: 0.85 }} className="icon-btn fp-skip" onClick={p.previous} aria-label="Previous">
        <SkipBack size={size} fill="currentColor" />
      </motion.button>
      <motion.button
        whileTap={{ scale: 0.88 }}
        whileHover={{ scale: 1.06 }}
        className={`play-btn ${big ? 'fp-play' : ''} ${p.isPlaying ? 'on' : ''}`}
        onClick={p.togglePlay}
        aria-label={p.isPlaying ? 'Pause' : 'Play'}
      >
        {p.isPlaying ? <Pause size={size} fill="currentColor" /> : <Play size={size} fill="currentColor" />}
      </motion.button>
      <motion.button whileTap={{ scale: 0.85 }} className="icon-btn fp-skip" onClick={p.next} aria-label="Next">
        <SkipForward size={size} fill="currentColor" />
      </motion.button>
      {big && (
        <button className={`icon-btn ${p.repeat ? 'active' : ''}`} onClick={p.toggleRepeat} aria-label="Repeat" aria-pressed={p.repeat}>
          <Repeat size={18} />
        </button>
      )}
    </div>
  )
}

// Floating player card in the bottom-right corner. Opens when a song is picked and
// minimises to a compact pill in the same corner.
export default function NowPlaying() {
  const p = usePlayer()
  const navigate = useNavigate()
  const [tab, setTab] = useState('artist')
  const { current, expanded } = p
  const cardRef = useRef(null)
  // Pulse the card with the bass: the visualizer reports the level every frame.
  const onBass = useCallback((level) => {
    cardRef.current?.style.setProperty('--bass', level.toFixed(3))
  }, [])

  useEffect(() => {
    if (!expanded) return
    const onKey = (e) => e.key === 'Escape' && p.setExpanded(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [expanded, p])

  if (!current) return null
  const album = current.album
  const pct = p.duration ? (p.progress / p.duration) * 100 : 0
  const order = p.queue.map((s, i) => ({ s, i }))
  const upNext = order.filter(({ i }) => i > p.index).concat(order.filter(({ i }) => i < p.index)).slice(0, 8)

  const openAlbum = (id) => navigate(`/album/${id}`)

  return (
    <motion.aside
      ref={cardRef}
      layout
      className={`fp ${expanded ? 'open' : 'mini'}`}
      aria-label="Now playing"
      initial={{ opacity: 0, y: 60, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 260, damping: 28 }}
      style={{ '--c': album?.color ?? '#ff3cac' }}
    >
      <div className="fp-glow" />
      <AnimatePresence mode="popLayout" initial={false}>
        {expanded ? (
          <motion.div
            key="open"
            className="fp-inner"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <header className="fp-head">
              <span className="fp-label">{p.isPlaying ? <><Equalizer /> Now playing</> : 'Paused'}</span>
              <button className="icon-btn" onClick={() => p.setExpanded(false)} aria-label="Minimise player">
                <ChevronDown size={22} />
              </button>
            </header>

            <AlbumArt album={album} playing={p.isPlaying} />

            <AnimatePresence mode="wait">
              <motion.div
                key={current.id}
                className="fp-titles"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
              >
                <h2>{current.title}</h2>
                <div className="np-sub">
                  <strong>{album?.artist?.name}</strong>
                  <span> · </span>
                  <button className="fp-link" onClick={() => openAlbum(album.id)}>{album?.title}</button>
                  {album?.release_year && <span> · {album.release_year}</span>}
                </div>
                <div className="chips fp-chips">
                  {current.genre && <span className="chip">{current.genre}</span>}
                  <span className="chip">Track {current.track_number}</span>
                  {!current.has_own_audio && <span className="chip demo" title="Film soundtracks are copyrighted, so a royalty-free demo track plays in their place. Put your own copy in backend/media to hear the real song.">Demo audio</span>}
                </div>
                <RateSong songId={current.id} />
              </motion.div>
            </AnimatePresence>

            <Visualizer mode="wave" color={album?.color} className="fp-wave" onBass={onBass} />

            <div className="seek">
              <span>{formatTime(p.progress)}</span>
              <input
                className="range"
                type="range"
                min={0}
                max={p.duration || 0}
                step={1}
                value={Math.min(p.progress, p.duration || 0)}
                style={{ '--p': `${pct}%` }}
                onChange={(e) => p.seek(Number(e.target.value))}
                aria-label="Seek"
              />
              <span>{formatTime(p.duration)}</span>
            </div>

            <Controls p={p} big />

            <div className="volume fp-volume">
              <button className="icon-btn" onClick={() => p.setVolume(p.volume > 0 ? 0 : 0.8)} aria-label="Mute">
                {p.volume > 0 ? <Volume2 size={18} /> : <VolumeX size={18} />}
              </button>
              <input
                className="range"
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={p.volume}
                style={{ '--p': `${p.volume * 100}%` }}
                onChange={(e) => p.setVolume(Number(e.target.value))}
                aria-label="Volume"
              />
            </div>

            <div className="fp-tabs" role="tablist">
              <button role="tab" aria-selected={tab === 'artist'} className={tab === 'artist' ? 'on' : ''} onClick={() => setTab('artist')}>Artist</button>
              <button role="tab" aria-selected={tab === 'next'} className={tab === 'next' ? 'on' : ''} onClick={() => setTab('next')}>Up next</button>
            </div>

            {tab === 'artist' ? (
              <ArtistCard artist={album?.artist} currentAlbumId={album?.id} onOpenAlbum={openAlbum} />
            ) : (
              <section className="np-card">
                {upNext.length === 0 && <div className="meta">Nothing queued after this song.</div>}
                <div className="song-list">
                  {upNext.map(({ s, i }) => (
                    <button key={`${s.id}-${i}`} className="song-row np-next" onClick={() => p.playAt(i)}>
                      <span className="np-next-cover" style={artStyle(s.album)} />
                      <span style={{ minWidth: 0, textAlign: 'left' }}>
                        <span className="title" style={{ display: 'block' }}>{s.title}</span>
                        <span className="meta">{s.album?.artist?.name}</span>
                      </span>
                      <span className="time">{s.duration_seconds ? formatTime(s.duration_seconds) : ''}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="mini"
            className="fp-mini"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <button className="fp-mini-info" onClick={() => p.setExpanded(true)} aria-label="Open player">
              <span
                className={`fp-mini-art ${p.isPlaying ? 'spin' : ''}`}
                style={album?.cover_url ? artStyle(album, 'center 22%') : { background: `linear-gradient(140deg, ${album?.color ?? '#ff3cac'}, #2b0a5c)` }}
              >
                {!album?.cover_url && initials(album?.title)}
              </span>
              <span style={{ minWidth: 0 }}>
                <span className="t">{current.title}</span>
                <span className="a">{album?.artist?.name} · {album?.title}</span>
              </span>
              <Visualizer mode="mini" color={album?.color} className="fp-mini-viz" onBass={onBass} />
            </button>
            <Controls p={p} />
            <button className="icon-btn" onClick={() => p.setExpanded(true)} aria-label="Expand player">
              <ChevronUp size={20} />
            </button>
            <div className="progress-line"><i style={{ width: `${pct}%` }} /></div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.aside>
  )
}
