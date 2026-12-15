import { act, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { formatTime } from '../api'
import { PlayerProvider, usePlayer } from '../context/PlayerContext'

const songs = [1, 2, 3].map((id) => ({
  id,
  title: `Song ${id}`,
  audio_url: `https://example.com/${id}.mp3`,
  duration_seconds: 200,
  album: { title: 'A', artist: { name: 'B' } },
}))

let player
function Probe() {
  player = usePlayer()
  return <div data-testid="now">{player.current?.title ?? 'none'}</div>
}

describe('formatTime', () => {
  it('formats seconds as m:ss', () => {
    expect(formatTime(0)).toBe('0:00')
    expect(formatTime(65)).toBe('1:05')
    expect(formatTime(NaN)).toBe('0:00')
  })
})

describe('PlayerContext', () => {
  it('plays a queue and moves next / previous with wrap-around', () => {
    render(
      <PlayerProvider>
        <Probe />
      </PlayerProvider>,
    )
    expect(screen.getByTestId('now')).toHaveTextContent('none')
    act(() => player.playQueue(songs, 0))
    expect(screen.getByTestId('now')).toHaveTextContent('Song 1')
    act(() => player.next())
    expect(screen.getByTestId('now')).toHaveTextContent('Song 2')
    act(() => player.next())
    act(() => player.next())
    expect(screen.getByTestId('now')).toHaveTextContent('Song 1')
    act(() => player.previous())
    expect(screen.getByTestId('now')).toHaveTextContent('Song 3')
  })
})
