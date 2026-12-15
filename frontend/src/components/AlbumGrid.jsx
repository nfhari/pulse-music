import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import Cover from './Cover'

const container = { hidden: {}, show: { transition: { staggerChildren: 0.06 } } }
const item = { hidden: { opacity: 0, y: 24, scale: 0.95 }, show: { opacity: 1, y: 0, scale: 1 } }

export default function AlbumGrid({ albums }) {
  return (
    <motion.div className="grid" variants={container} initial="hidden" animate="show">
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
