export const BASE = import.meta.env.VITE_API_URL ?? ''

// Audio is streamed through the API so the visualizer can analyse it (same origin + CORS).
export const streamUrl = (song) => `${BASE}/api/songs/${song.id}/stream?src=${song.has_own_audio ? 'own' : 'demo'}`

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export async function api(path, { method = 'GET', body, token } = {}) {
  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (res.status === 204) return null
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const detail = typeof data?.detail === 'string' ? data.detail : 'Something went wrong'
    throw new ApiError(res.status, detail)
  }
  return data
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

// Count a listen (the player calls this after 30 seconds of playback, or at the end).
export function recordPlay(songId) {
  let token = null
  try {
    token = JSON.parse(localStorage.getItem('pulse.auth'))?.token ?? null
  } catch {
    /* anonymous */
  }
  return api(`/api/songs/${songId}/play`, { method: 'POST', token }).catch(() => {})
}
