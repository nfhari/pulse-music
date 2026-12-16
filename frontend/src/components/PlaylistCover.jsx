import { useEffect, useState } from 'react'
import { api } from '../api'
import { artStyle } from './Cover'

// Film posters from the catalog, fetched once and shared, so a list with no songs yet
// still gets a poster cover instead of a plain icon.
let catalogPosters = null
function useCatalogPosters() {
  const [posters, setPosters] = useState(() => (Array.isArray(catalogPosters) ? catalogPosters : []))
  useEffect(() => {
    if (Array.isArray(catalogPosters)) return
    catalogPosters ??= api('/api/albums').then((albums) => (catalogPosters = albums.filter((a) => a.cover_url)))
    catalogPosters.then((list) => setPosters(list)).catch(() => {})
  }, [])
  return posters
}

const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

// Album-style cover for a list: a 2x2 collage of film posters from its songs (one big poster
// when it holds songs from fewer than 4 films). An empty list borrows 4 catalog posters,
// picked by `seed` so each list keeps its own look.
export default function PlaylistCover({ covers = [], seed = 0, className = '', children }) {
  const catalog = useCatalogPosters()
  let tiles = covers.filter((c) => c?.cover_url)
  if (!tiles.length && catalog.length) {
    const start = hash(seed) % catalog.length
    tiles = [0, 1, 2, 3].map((i) => catalog[(start + i * 7) % catalog.length])
  }
  tiles = tiles.length >= 4 ? tiles.slice(0, 4) : tiles.slice(0, 1)
  return (
    <div className={`cover collage ${tiles.length === 4 ? 'four' : ''} ${className}`} role="img" aria-label="List cover">
      {tiles.map((album) => (
        <span key={album.id} className="tile" style={artStyle(album)} />
      ))}
      {children}
    </div>
  )
}

// The distinct albums of a list of songs, in order.
export const coversOf = (songs) => [...new Map(songs.map((s) => [s.album?.id, s.album])).values()].filter(Boolean)
