import { useState } from 'react'
import { motion } from 'framer-motion'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function Login() {
  const { signIn, register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ email: '', name: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (mode === 'login') await signIn(form.email, form.password)
      else await register(form.email, form.name, form.password)
      navigate(location.state?.from ?? '/library')
    } catch (err) {
      setError(err.status === 422 ? 'Check your email, and use a password of at least 8 characters.' : err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <motion.form
      className="auth-card"
      onSubmit={submit}
      initial={{ opacity: 0, y: 30, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
    >
      <h1 className="page-title gradient-text" style={{ fontSize: 40 }}>
        {mode === 'login' ? 'Welcome back' : 'Join the vibe'}
      </h1>
      <p className="subtitle">{mode === 'login' ? 'Sign in to your playlists.' : 'Create an account to save playlists.'}</p>
      {mode === 'register' && (
        <div className="field">
          <label htmlFor="name">Display name</label>
          <input id="name" required value={form.name} onChange={set('name')} />
        </div>
      )}
      <div className="field">
        <label htmlFor="email">Email</label>
        <input id="email" type="email" required autoComplete="email" value={form.email} onChange={set('email')} />
      </div>
      <div className="field">
        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          required
          minLength={8}
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          value={form.password}
          onChange={set('password')}
        />
      </div>
      {error && <div className="error">{error}</div>}
      <button className="btn" type="submit" disabled={busy} style={{ width: '100%', justifyContent: 'center' }}>
        {busy ? 'One sec…' : mode === 'login' ? 'Sign in' : 'Create account'}
      </button>
      <p className="subtitle" style={{ marginTop: 18, marginBottom: 0, textAlign: 'center' }}>
        {mode === 'login' ? 'New here? ' : 'Already have an account? '}
        <button type="button" className="gradient-text" style={{ fontWeight: 700 }} onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
          {mode === 'login' ? 'Create an account' : 'Sign in'}
        </button>
      </p>
    </motion.form>
  )
}
