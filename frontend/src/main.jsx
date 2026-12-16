import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { AuthProvider } from './context/AuthContext'
import { PlayerProvider } from './context/PlayerContext'
import Album from './pages/Album'
import Charts from './pages/Charts'
import Home from './pages/Home'
import Library from './pages/Library'
import Login from './pages/Login'
import Playlist from './pages/Playlist'
import Search from './pages/Search'
import './styles.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <PlayerProvider>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Home />} />
              <Route path="search" element={<Search />} />
              <Route path="top" element={<Charts kind="top" key="top" />} />
              <Route path="top-rated" element={<Charts kind="rated" key="rated" />} />
              <Route path="recent" element={<Charts kind="recent" key="recent" />} />
              <Route path="album/:id" element={<Album />} />
              <Route path="library" element={<Library />} />
              <Route path="playlist/:id" element={<Playlist />} />
              <Route path="login" element={<Login />} />
              <Route path="*" element={<div className="empty">Lost the beat. This page doesn’t exist.</div>} />
            </Route>
          </Routes>
        </PlayerProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
)
