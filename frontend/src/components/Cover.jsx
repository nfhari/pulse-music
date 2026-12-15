// Albums without artwork get a generated gradient cover from their accent color.
export default function Cover({ album, className = '', children }) {
  const color = album?.color ?? '#ff3cac'
  const style = album?.cover_url
    ? { backgroundImage: `url(${album.cover_url})`, backgroundSize: 'cover' }
    : { background: `linear-gradient(135deg, ${color}, #1a0b3d 120%)` }
  const initials = (album?.title ?? '?')
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
  return (
    <div className={`cover ${className}`} style={style} aria-hidden="true">
      {!album?.cover_url && initials}
      {children}
    </div>
  )
}
