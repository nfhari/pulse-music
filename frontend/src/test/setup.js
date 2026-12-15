import '@testing-library/jest-dom/vitest'

// jsdom has no media playback; stub what the player uses.
window.HTMLMediaElement.prototype.play = function play() {
  return Promise.resolve()
}
window.HTMLMediaElement.prototype.pause = function pause() {}
