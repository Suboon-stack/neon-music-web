import { useEffect, useState } from 'react'
import { songs } from '../../data/homeCatalog'

const catalogQueue = songs.map((song) => song.id)

function shuffleQueue(queue: string[], currentId: string) {
  const remaining = queue.filter((id) => id !== currentId)
  for (let i = remaining.length - 1; i > 0; i--) {
    const other = Math.floor(Math.random() * (i + 1))
    const item = remaining[i]
    remaining[i] = remaining[other]
    remaining[other] = item
  }
  return [currentId, ...remaining]
}

export function usePreviewPlayer() {
  const [queue, setQueue] = useState(catalogQueue)
  const [shuffledQueue, setShuffledQueue] = useState<string[] | null>(null)
  const [trackId, setTrackId] = useState(catalogQueue[0])
  const [elapsed, setElapsed] = useState(0)
  const [previewRun, setPreviewRun] = useState(0)
  const [isRunning, setIsRunning] = useState(false)
  const [repeat, setRepeat] = useState(false)
  const [volume, setVolume] = useState(75)
  const track = songs.find((song) => song.id === trackId) ?? songs[0]
  const isPreviewing = isRunning && (repeat || elapsed < track.durationSeconds)
  const isShuffled = shuffledQueue !== null
  const order = shuffledQueue ?? queue
  const currentIndex = order.indexOf(trackId)
  const upcoming = [...order.slice(currentIndex + 1), ...order.slice(0, currentIndex)]
    .flatMap((id) => songs.filter((song) => song.id === id))

  useEffect(() => {
    if (!isPreviewing) return

    // The timer updates the UI only. It never loads or plays any media.
    const interval = window.setInterval(() => {
      setElapsed((seconds) => {
        const next = seconds + 1
        if (repeat && next >= track.durationSeconds) return 0
        return Math.min(next, track.durationSeconds)
      })
    }, 1000)
    return () => window.clearInterval(interval)
  }, [isPreviewing, previewRun, repeat, track.id, track.durationSeconds])

  function resetProgress() {
    setElapsed(0)
    // Restart the timer even when the selected track and play state stay the same.
    setPreviewRun((run) => run + 1)
  }

  function start(songIds: string[], { trackId: firstId = songIds[0], shuffle = isShuffled } = {}) {
    if (!songIds.includes(firstId)) return

    setQueue(songIds)
    setShuffledQueue(shuffle ? shuffleQueue(songIds, firstId) : null)
    setTrackId(firstId)
    resetProgress()
    setIsRunning(true)
  }

  function shuffleCollection(songIds: string[]) {
    const randomIndex = Math.floor(Math.random() * songIds.length)
    start(songIds, { trackId: songIds[randomIndex], shuffle: true })
  }

  function toggle() {
    if (elapsed >= track.durationSeconds) setElapsed(0)
    setIsRunning(!isPreviewing)
  }

  function selectTrack(id: string, running: boolean) {
    if (!order.includes(id)) return
    setTrackId(id)
    resetProgress()
    setIsRunning(running)
  }

  function skip(offset: number) {
    selectTrack(order[(currentIndex + offset + order.length) % order.length], isPreviewing)
  }

  function playQueuedTrack(id: string) {
    selectTrack(id, true)
  }

  function seek(seconds: number) {
    setIsRunning(isPreviewing)
    setElapsed(seconds)
  }

  return {
    track, upcoming, playQueuedTrack, elapsed, isPreviewing, start, shuffleCollection, toggle, skip, seek, volume, setVolume,
    repeat, toggleRepeat: () => {
      if (!isPreviewing) setIsRunning(false)
      setRepeat(!repeat)
    },
    isShuffled, toggleShuffle: () => setShuffledQueue(isShuffled ? null : shuffleQueue(queue, trackId)),
  }
}
