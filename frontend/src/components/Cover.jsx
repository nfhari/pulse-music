// Album artwork: the film's poster when we have one (from TMDB), otherwise a gradient in the
// album's accent colour with its initials.
export function artStyle(album, position = 'center top') {
  const color = album?.color ?? '#ff3cac'
  return album?.cover_url
    ? { backgroundImage: `url(${album.cover_url})`, backgroundSize: 'cover', backgroundPosition: position, backgroundColor: color }
    : { background: `linear-gradient(135deg, ${color}, #1a0b3d 120%)` }
}

export const initials = (title) =>
  (title ?? '?')
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)

export default function Cover({ album, className = '', children }) {
  return (
    <div className={`cover ${className}`} style={artStyle(album)} role="img" aria-label={album?.cover_url ? `${album.title} poster` : undefined}>
      {!album?.cover_url && <span aria-hidden="true">{initials(album?.title)}</span>}
      {children}
    </div>
  )
}

