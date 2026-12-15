import { useEffect, useState } from 'react'
import { Search as SearchIcon } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { api } from '../api'
import AlbumGrid from '../components/AlbumGrid'
import SongList from '../components/SongList'

const SUGGESTIONS = ['Ilaiyaraaja', 'Keeravani', 'Devi Sri Prasad', 'Melody', 'Mass', 'Romantic', '1989', '2022']

export default function Search() {
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState(params.get('q') ?? '')
  const [results, setResults] = useState(null)
  const [loading, setLoading] = useState(false)

  // Debounce typing so we don't hit the API on every keystroke.
  useEffect(() => {
    const q = query.trim()
    const handle = setTimeout(() => {
      setParams(q ? { q } : {}, { replace: true })
      if (!q) {
        setResults(null)
        return
      }
      setLoading(true)
      api(`/api/search?q=${encodeURIComponent(q)}`)
        .then(setResults)
        .catch(() => setResults({ songs: [], albums: [], artists: [] }))
        .finally(() => setLoading(false))
    }, 250)
    return () => clearTimeout(handle)
  }, [query, setParams])

  const nothing = results && !results.songs.length && !results.albums.length

  return (
    <>
      <h1 className="page-title">Search</h1>
      <label className="search-box">
        <SearchIcon size={20} />
        <input
          autoFocus
          placeholder="Songs, films, composers or a year"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search songs, albums or artists"
        />
      </label>

      {!query && (
        <div className="chips">
          {SUGGESTIONS.map((s) => (
            <button key={s} className="chip" onClick={() => setQuery(s)}>{s}</button>
          ))}
        </div>
      )}

      {loading && <div className="meta">Searching…</div>}
      {nothing && <div className="empty">Nothing matched “{query}”. Try another vibe.</div>}

      {results?.albums.length > 0 && (
        <>
          <h2 className="section-title">Albums</h2>
          <AlbumGrid albums={results.albums} />
        </>
      )}
      {results?.songs.length > 0 && (
        <>
          <h2 className="section-title">Songs</h2>
          <SongList songs={results.songs} />
        </>
      )}
    </>
  )
}
