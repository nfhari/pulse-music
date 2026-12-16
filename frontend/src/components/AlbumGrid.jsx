import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import Cover from './Cover'
import PlaylistCover from './PlaylistCover'

const container = { hidden: {}, show: { transition: { staggerChildren: 0.06 } } }
const item = { hidden: { opacity: 0, y: 24, scale: 0.95 }, show: { opacity: 1, y: 0, scale: 1 } }

// lists: extra album-style cards shown first, e.g. { key, to, title, subtitle, covers, icon, badge }.
export default function AlbumGrid({ albums, lists = [] }) {
  return (
    <motion.div className="grid" variants={container} initial="hidden" animate="show">
      {lists.map((l) => (
        <motion.div key={l.key} variants={item} whileHover={{ y: -6, rotate: -0.5 }} whileTap={{ scale: 0.97 }}>
          <Link to={l.to} className="album-card list-card">
            <PlaylistCover covers={l.covers} seed={l.key}>
              <span className="cover-badge">{l.badge}</span>
            </PlaylistCover>
            <h3>{l.title}</h3>
            <p>{l.subtitle}</p>
          </Link>
        </motion.div>
      ))}
      {albums.map((album) => (
        <motion.div key={album.id} variants={item} whileHover={{ y: -6, rotate: -0.5 }} whileTap={{ scale: 0.97 }}>
          <Link to={`/album/${album.id}`} className="album-card">
            <Cover album={album} />
            <h3>{album.title}</h3>
            <p>{album.artist.name}</p>
          </Link>
        </motion.div>
      ))}
    </motion.div>
  )
}
