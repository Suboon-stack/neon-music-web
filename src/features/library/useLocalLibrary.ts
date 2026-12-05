import { useEffect, useRef, useState } from 'react'
import { playlists as samplePlaylists } from '../../data/homeCatalog'
import { catalogSongIds, libraryKey, playlistNameError, readLibrary, writeLibrary } from './libraryStorage'
import type { LibraryData, LibrarySnapshot } from './libraryStorage'

type SaveResult = { ok: true } | { ok: false; error: string }

const corruptMessage = 'Saved Library data is damaged. Changes are paused to protect the original data.'
const storageMessage = 'Browser storage is unavailable. Your change was not saved.'

function readError(status: LibrarySnapshot['status']) {
  if (status === 'corrupt') return corruptMessage
  if (status === 'unavailable') return storageMessage
  return null
}

function toggleId(ids: string[], id: string) {
  return ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]
}

export function useLocalLibrary() {
  const [initial] = useState(() => readLibrary())
  const latest = useRef(initial)
  const [data, setData] = useState(initial.data)
  const [storageError, setStorageError] = useState<string | null>(() => readError(initial.status))

  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key !== libraryKey && event.key !== null) return
      const snapshot = readLibrary(latest.current)
      if (snapshot === latest.current) return
      latest.current = snapshot
      setData(snapshot.data)
      setStorageError(readError(snapshot.status))
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  function update(change: (current: LibraryData) => LibraryData | string): SaveResult {
    // Apply each action to the latest data, even before React renders or a storage event arrives.
    const previous = readLibrary(latest.current)
    latest.current = previous
    setData(previous.data)
    const error = readError(previous.status)
    if (error) {
      setStorageError(error)
      return { ok: false, error }
    }

    const next = change(previous.data)
    if (typeof next === 'string') return { ok: false, error: next }
    try {
      latest.current = writeLibrary(next)
      setData(next)
      setStorageError(null)
      return { ok: true }
    } catch {
      setStorageError(storageMessage)
      return { ok: false, error: storageMessage }
    }
  }

  function toggleSong(id: string): SaveResult {
    if (!catalogSongIds.has(id)) return { ok: false, error: 'This song is no longer available.' }
    return update((current) => ({ ...current, likedSongIds: toggleId(current.likedSongIds, id) }))
  }

  function toggleCollection(id: string) {
    return update((current) => ({ ...current, favoriteCollectionIds: toggleId(current.favoriteCollectionIds, id) }))
  }

  function savePlaylist(name: string, id?: string) {
    return update((current) => {
      const error = playlistNameError(name, [...samplePlaylists, ...current.playlists], id)
      if (id && !current.playlists.some((entry) => entry.id === id)) return 'This playlist is no longer available.'
      if (error) return error

      const trimmed = name.trim()
      const playlists = id
        ? current.playlists.map((entry) => entry.id === id ? { ...entry, name: trimmed } : entry)
        : [...current.playlists, { id: createPlaylistId(), name: trimmed, songIds: [] }]
      return { ...current, playlists }
    })
  }

  function deletePlaylist(id: string) {
    return update((current) => ({
      ...current,
      playlists: current.playlists.filter((playlist) => playlist.id !== id),
      favoriteCollectionIds: current.favoriteCollectionIds.filter((favorite) => favorite !== `playlist:${id}`),
    }))
  }

  function editTracks(id: string, change: (ids: string[]) => string[]) {
    return update((current) => {
      if (!current.playlists.some((playlist) => playlist.id === id)) return 'This playlist is no longer available.'
      return {
        ...current,
        playlists: current.playlists.map((playlist) =>
          playlist.id === id ? { ...playlist, songIds: change(playlist.songIds) } : playlist),
      }
    })
  }

  function addPlaylistTracks(id: string, ids: string[]) {
    return editTracks(id, (current) => [...new Set([...current, ...ids.filter((songId) => catalogSongIds.has(songId))])])
  }

  function removePlaylistTrack(id: string, songId: string) {
    return editTracks(id, (current) => current.filter((item) => item !== songId))
  }

  return { ...data, storageError, reportSaveError: setStorageError, toggleSong, toggleCollection, savePlaylist, deletePlaylist, addPlaylistTracks, removePlaylistTrack }
}

function createPlaylistId() {
  const values = crypto.getRandomValues(new Uint32Array(4))
  const id = Array.from(values, (part) => part.toString(16).padStart(8, '0')).join('')
  return `user-${id}`
}
