import { useEffect, useState } from 'react'
import { Star } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../context/AuthContext'

// Five stars. With onRate they are buttons (hover previews the rating); without, a display.
export function StarRow({ value = 0, onRate, size = 18, label = 'Rating' }) {
  const [hover, setHover] = useState(0)
  const shown = hover || value
  return (
    <span className={`stars ${onRate ? 'interactive' : ''}`} role={onRate ? 'radiogroup' : 'img'} aria-label={onRate ? label : `${value} out of 5 stars`} onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => {
        const full = shown >= n
        const half = !full && shown >= n - 0.5
        const icon = <Star size={size} className={full ? 'on' : half ? 'half' : ''} fill={full || half ? 'currentColor' : 'none'} />
        return onRate ? (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onMouseEnter={() => setHover(n)} onClick={() => onRate(n)}>
            {icon}
          </button>
        ) : (
          <span key={n}>{icon}</span>
        )
      })}
    </span>
  )
}

// Rate the given song. Signed-out listeners are sent to sign in. Clicking your current rating clears it.
export default function RateSong({ songId, size = 18 }) {
  const { token } = useAuth()
  const navigate = useNavigate()
  const [summary, setSummary] = useState(null)

  useEffect(() => {
    let live = true
    setSummary(null)
    api(`/api/songs/${songId}/rating`, { token }).then((s) => live && setSummary(s)).catch(() => {})
    return () => { live = false }
  }, [songId, token])

  const rate = async (stars) => {
    if (!token) return navigate('/login', { state: { from: window.location.pathname } })
    if (summary?.mine === stars) {
      await api(`/api/songs/${songId}/rating`, { method: 'DELETE', token })
      setSummary(await api(`/api/songs/${songId}/rating`, { token }))
    } else {
      setSummary(await api(`/api/songs/${songId}/rating`, { method: 'PUT', body: { stars }, token }))
    }
  }

  const count = summary?.count ?? 0
  return (
    <div className="rate-song">
      <StarRow value={summary?.mine ?? 0} onRate={rate} size={size} label="Rate this song" />
      <span className="rate-meta">
        {!token ? 'Sign in to rate' : summary?.mine ? 'Your rating' : 'Rate this song'}
        {count > 0 && ` · ★ ${summary.average.toFixed(1)} from ${count} ${count === 1 ? 'rating' : 'ratings'}`}
      </span>
    </div>
  )
}
