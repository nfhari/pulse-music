import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { recordPlay, streamUrl } from '../api'

const COUNT_AFTER_SECONDS = 30

const PlayerContext = createContext(null)

export function PlayerProvider({ children }) {
  const audioRef = useRef(null)
  if (audioRef.current === null && typeof Audio !== 'undefined') {
    audioRef.current = new Audio()
    audioRef.current.preload = 'metadata'
    audioRef.current.crossOrigin = 'anonymous'
  }

  // Web Audio graph for the visualizer: <audio> -> analyser -> speakers. Built on first play,
  // because browsers only allow audio contexts after the user has interacted with the page.
  const graphRef = useRef(null)
  // A listen counts once per load, after 30s of playback or when the song ends.
  const countedRef = useRef(false)
  const currentRef = useRef(null)
  const srcKeyRef = useRef(null)
  const ensureGraph = useCallback(() => {
    const Ctx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)
    if (!Ctx || !audioRef.current) return null
    if (!graphRef.current) {
      const ctx = new Ctx()
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 256
      analyser.smoothingTimeConstant = 0.82
      ctx.createMediaElementSource(audioRef.current).connect(analyser)
      analyser.connect(ctx.destination)
      graphRef.current = { ctx, analyser }
    }
    if (graphRef.current.ctx.state === 'suspended') graphRef.current.ctx.resume()
    return graphRef.current
  }, [])
  const getAnalyser = useCallback(() => graphRef.current?.analyser ?? null, [])

  const [queue, setQueue] = useState([])
  const [index, setIndex] = useState(-1)
  const [isPlaying, setIsPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolumeState] = useState(0.8)
  const [shuffle, setShuffle] = useState(false)
  const [repeat, setRepeat] = useState(false)
  const [expanded, setExpanded] = useState(false)

  const current = index >= 0 ? queue[index] : null
  currentRef.current = current

  const countPlay = useCallback(() => {
    if (countedRef.current || !currentRef.current) return
    countedRef.current = true
    recordPlay(currentRef.current.id)
  }, [])

  // Load a new source whenever the current track changes.
  useEffect(() => {
    const audio = audioRef.current
    if (!audio || !current) return
    const key = streamUrl(current)
    if (srcKeyRef.current !== key) {
      srcKeyRef.current = key
      countedRef.current = false
      audio.src = streamUrl(current)
      setProgress(0)
      setDuration(current.duration_seconds ?? 0)
    }
    ensureGraph()
    audio.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false))
  }, [current, ensureGraph])

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume
  }, [volume])

  const next = useCallback(() => {
    if (!queue.length) return
    if (shuffle && queue.length > 1) {
      let n = index
      while (n === index) n = Math.floor(Math.random() * queue.length)
      setIndex(n)
    } else {
      setIndex((i) => (i + 1) % queue.length)
    }
  }, [queue.length, shuffle, index])

  const previous = useCallback(() => {
    const audio = audioRef.current
    // Like most players: restart the song if we're more than 3 seconds in.
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0
      return
    }
    if (!queue.length) return
    setIndex((i) => (i - 1 + queue.length) % queue.length)
  }, [queue.length])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    const onTime = () => {
      setProgress(audio.currentTime)
      if (audio.currentTime >= COUNT_AFTER_SECONDS) countPlay()
    }
    const onMeta = () => Number.isFinite(audio.duration) && setDuration(audio.duration)
    const onPlay = () => setIsPlaying(true)
    const onPause = () => setIsPlaying(false)
    const onEnded = () => {
      countPlay()
      countedRef.current = false // a repeat or replay counts again
      if (repeat) {
        audio.currentTime = 0
        audio.play()
      } else next()
    }
    audio.addEventListener('timeupdate', onTime)
    audio.addEventListener('loadedmetadata', onMeta)
    audio.addEventListener('play', onPlay)
    audio.addEventListener('pause', onPause)
    audio.addEventListener('ended', onEnded)
    return () => {
      audio.removeEventListener('timeupdate', onTime)
      audio.removeEventListener('loadedmetadata', onMeta)
      audio.removeEventListener('play', onPlay)
      audio.removeEventListener('pause', onPause)
      audio.removeEventListener('ended', onEnded)
    }
  }, [next, repeat, countPlay])

  const playQueue = useCallback((songs, startIndex = 0) => {
    if (!songs?.length) return
    setQueue(songs)
    setIndex(startIndex)
    setExpanded(true)
  }, [])

  const playAt = useCallback((i) => setIndex(i), [])

  const togglePlay = useCallback(() => {
    const audio = audioRef.current
    if (!audio || !current) return
    if (audio.paused) {
      ensureGraph()
      audio.play().catch(() => {})
    }
    else audio.pause()
  }, [current, ensureGraph])

  const seek = useCallback((seconds) => {
    if (audioRef.current) audioRef.current.currentTime = seconds
    setProgress(seconds)
  }, [])

  // Keyboard shortcuts and OS media keys (lock screen controls on phones).
  useEffect(() => {
    const onKey = (e) => {
      if (['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return
      if (e.code === 'Space') {
        e.preventDefault()
        togglePlay()
      } else if (e.code === 'ArrowRight' && e.shiftKey) next()
      else if (e.code === 'ArrowLeft' && e.shiftKey) previous()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [togglePlay, next, previous])

  useEffect(() => {
    if (!('mediaSession' in navigator) || !current) return
    navigator.mediaSession.metadata = new window.MediaMetadata({
      title: current.title,
      artist: current.album?.artist?.name,
      album: current.album?.title,
    })
    navigator.mediaSession.setActionHandler('play', togglePlay)
    navigator.mediaSession.setActionHandler('pause', togglePlay)
    navigator.mediaSession.setActionHandler('nexttrack', next)
    navigator.mediaSession.setActionHandler('previoustrack', previous)
  }, [current, togglePlay, next, previous])

  const value = useMemo(
    () => ({
      queue, index, current, isPlaying, expanded, setExpanded, playAt, getAnalyser, progress, duration, volume, shuffle, repeat,
      playQueue, togglePlay, next, previous, seek,
      setVolume: setVolumeState,
      toggleShuffle: () => setShuffle((s) => !s),
      toggleRepeat: () => setRepeat((r) => !r),
    }),
    [queue, index, current, isPlaying, expanded, playAt, getAnalyser, progress, duration, volume, shuffle, repeat, playQueue, togglePlay, next, previous, seek],
  )
  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>
}

export const usePlayer = () => useContext(PlayerContext)
