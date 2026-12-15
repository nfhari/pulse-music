import { useEffect, useRef } from 'react'
import { usePlayer } from '../context/PlayerContext'

// Music-reactive canvas. Reads the live frequency spectrum from the player's Web Audio analyser.
// If the analyser isn't available (old browser, audio blocked), it falls back to a gentle
// synthetic motion so the player never looks frozen while playing.
//
//   mode="ring"  bars bursting out around the album artwork
//   mode="wave"  mirrored equalizer wave
//   mode="mini"  five small bars for the compact player
//
// onBass(level 0..1) is called every frame so the parent can pulse with the beat.
export default function Visualizer({ mode = 'wave', color = '#ff3cac', className = '', onBass }) {
  const canvasRef = useRef(null)
  const { getAnalyser, isPlaying } = usePlayer()
  const playingRef = useRef(isPlaying)
  const onBassRef = useRef(onBass)
  playingRef.current = isPlaying
  onBassRef.current = onBass

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext?.('2d')
    if (!ctx) return
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

    let w = 0
    let h = 0
    const resize = () => {
      const dpr = window.devicePixelRatio || 1
      const rect = canvas.getBoundingClientRect()
      w = rect.width
      h = rect.height
      canvas.width = Math.max(1, Math.round(w * dpr))
      canvas.height = Math.max(1, Math.round(h * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null
    ro?.observe(canvas)

    const bins = new Uint8Array(128)
    const smooth = new Float32Array(128) // eases bars down when paused
    let raf = 0
    let silentFrames = 0

    const read = (t) => {
      const analyser = getAnalyser()
      let live = false
      if (analyser && playingRef.current) {
        analyser.getByteFrequencyData(bins)
        let sum = 0
        for (let i = 0; i < bins.length; i++) sum += bins[i]
        silentFrames = sum === 0 ? silentFrames + 1 : 0
        live = silentFrames < 30
      }
      for (let i = 0; i < 128; i++) {
        let target = 0
        if (playingRef.current) {
          target = live
            ? bins[i] / 255
            : 0.25 + 0.2 * Math.sin(t / 260 + i * 0.35) * Math.sin(t / 610 + i * 0.12) + (i < 8 ? 0.25 * Math.abs(Math.sin(t / 230)) : 0)
        }
        smooth[i] += (target - smooth[i]) * (target > smooth[i] ? 0.6 : 0.12)
      }
    }

    const drawRing = () => {
      const cx = w / 2
      const cy = h / 2
      const base = Math.min(w, h) * 0.39
      const maxLen = Math.min(w, h) * 0.11
      const n = 72
      ctx.lineCap = 'round'
      ctx.shadowColor = color
      ctx.shadowBlur = 14
      for (let i = 0; i < n; i++) {
        // mirror the spectrum so the ring is symmetric left/right
        const k = i < n / 2 ? i : n - 1 - i
        const v = smooth[2 + Math.floor((k / (n / 2)) * 44)]
        const len = 4 + v * maxLen
        const a = (i / n) * Math.PI * 2 - Math.PI / 2
        const x1 = cx + Math.cos(a) * base
        const y1 = cy + Math.sin(a) * base
        const x2 = cx + Math.cos(a) * (base + len)
        const y2 = cy + Math.sin(a) * (base + len)
        ctx.strokeStyle = i % 2 ? color : '#ffffff'
        ctx.globalAlpha = 0.35 + v * 0.65
        ctx.lineWidth = 3.2
        ctx.beginPath()
        ctx.moveTo(x1, y1)
        ctx.lineTo(x2, y2)
        ctx.stroke()
      }
      ctx.globalAlpha = 1
      ctx.shadowBlur = 0
    }

    const drawWave = () => {
      const n = 48
      const gap = 3
      const bw = (w - gap * (n - 1)) / n
      const mid = h / 2
      const grad = ctx.createLinearGradient(0, 0, w, 0)
      grad.addColorStop(0, '#ff3cac')
      grad.addColorStop(0.5, color)
      grad.addColorStop(1, '#2b86c5')
      ctx.fillStyle = grad
      for (let i = 0; i < n; i++) {
        // centre-weighted: low frequencies in the middle, fading out to both sides
        const k = Math.abs(i - n / 2) / (n / 2)
        const v = smooth[Math.floor(k * 60)]
        const bh = Math.max(2, v * (h - 4))
        const x = i * (bw + gap)
        ctx.globalAlpha = 0.45 + v * 0.55
        ctx.beginPath()
        ctx.roundRect ? ctx.roundRect(x, mid - bh / 2, bw, bh, bw / 2) : ctx.rect(x, mid - bh / 2, bw, bh)
        ctx.fill()
      }
      ctx.globalAlpha = 1
    }

    const drawMini = () => {
      const n = 5
      const bw = w / (n * 1.8)
      ctx.fillStyle = color
      for (let i = 0; i < n; i++) {
        const v = smooth[2 + i * 9]
        const bh = Math.max(3, v * h)
        const x = i * bw * 1.8
        ctx.beginPath()
        ctx.roundRect ? ctx.roundRect(x, h - bh, bw, bh, bw / 2) : ctx.rect(x, h - bh, bw, bh)
        ctx.fill()
      }
    }

    const frame = (t) => {
      read(reduce ? 0 : t)
      ctx.clearRect(0, 0, w, h)
      if (mode === 'ring') drawRing()
      else if (mode === 'mini') drawMini()
      else drawWave()
      if (onBassRef.current) {
        const bass = (smooth[1] + smooth[2] + smooth[3] + smooth[4]) / 4
        onBassRef.current(bass)
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      ro?.disconnect()
    }
  }, [mode, color, getAnalyser])

  return <canvas ref={canvasRef} className={`viz viz-${mode} ${className}`} aria-hidden="true" />
}
