import { AnimatePresence, motion } from 'framer-motion'
import { Pause, Play, Repeat, Shuffle, SkipBack, SkipForward, Volume2, VolumeX } from 'lucide-react'
import { formatTime } from '../api'
import { usePlayer } from '../context/PlayerContext'
import Cover from './Cover'

export default function PlayerBar() {
  const p = usePlayer()
  const { current } = p
  const pct = p.duration ? (p.progress / p.duration) * 100 : 0

  return (
    <AnimatePresence>
      {current && (
        <motion.footer
          className="player"
          initial={{ y: 120, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 120, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 26 }}
        >
          <div className="now">
            <motion.div
              key={current.id}
              initial={{ rotate: -90, scale: 0.6 }}
              animate={{ rotate: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 200 }}
            >
              <Cover album={current.album} className="mini-cover" />
            </motion.div>
            <div className="info">
              <AnimatePresence mode="wait">
                <motion.div
                  key={current.id}
                  initial={{ y: 10, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -10, opacity: 0 }}
                >
                  <div className="t">{current.title}</div>
                  <div className="a">{current.album?.artist?.name}</div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          <div className="controls">
            <div className="buttons">
              <button className={`icon-btn secondary ${p.shuffle ? 'active' : ''}`} onClick={p.toggleShuffle} aria-label="Shuffle" aria-pressed={p.shuffle}>
                <Shuffle size={18} />
              </button>
              <motion.button whileTap={{ scale: 0.85 }} className="icon-btn" onClick={p.previous} aria-label="Previous">
                <SkipBack size={22} fill="currentColor" />
              </motion.button>
              <motion.button
                whileTap={{ scale: 0.85 }}
                whileHover={{ scale: 1.08 }}
                className={`play-btn ${p.isPlaying ? 'on' : ''}`}
                onClick={p.togglePlay}
                aria-label={p.isPlaying ? 'Pause' : 'Play'}
              >
                {p.isPlaying ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}
              </motion.button>
              <motion.button whileTap={{ scale: 0.85 }} className="icon-btn" onClick={p.next} aria-label="Next">
                <SkipForward size={22} fill="currentColor" />
              </motion.button>
              <button className={`icon-btn secondary ${p.repeat ? 'active' : ''}`} onClick={p.toggleRepeat} aria-label="Repeat" aria-pressed={p.repeat}>
                <Repeat size={18} />
              </button>
            </div>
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
          </div>

          <div className="volume">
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
          <div className="progress-line"><i style={{ width: `${pct}%` }} /></div>
        </motion.footer>
      )}
    </AnimatePresence>
  )
}
