import { albums, playlists, songs } from '../../data/homeCatalog'
import type { Playlist } from '../../types/music'

export interface LibraryData {
  playlists: Playlist[]
  likedSongIds: string[]
  favoriteCollectionIds: string[]
}

export const libraryKey = 'neon-music.library.v1'
export const maxPlaylistNameLength = 50
export const catalogSongIds = new Set(songs.map((song) => song.id))
const emptyLibrary: LibraryData = { playlists: [], likedSongIds: [], favoriteCollectionIds: [] }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function knownIds(value: unknown, allowed: Set<string>) {
  if (!Array.isArray(value)) return []
  return [...new Set(value.filter((id): id is string => typeof id === 'string' && allowed.has(id)))]
}

export function playlistNameError(name: string, entries: Playlist[], exceptId?: string) {
  const trimmed = name.trim()
  if (!trimmed) return 'Enter a playlist name.'
  if (trimmed.length > maxPlaylistNameLength) return `Use ${maxPlaylistNameLength} characters or fewer.`
  if (trimmed.toLowerCase() === 'liked songs' || entries.some((playlist) =>
    playlist.id !== exceptId && playlist.name.toLowerCase() === trimmed.toLowerCase())) {
    return 'That playlist name is already in use.'
  }
  return ''
}

type StoredLibrary = { status: 'ready' | 'corrupt'; data: LibraryData }

function parseLibrary(raw: string | null, fallback: LibraryData): StoredLibrary {
  if (raw === null) return { status: 'ready', data: emptyLibrary }

  let stored: unknown
  try {
    stored = JSON.parse(raw)
  } catch {
    return { status: 'corrupt', data: fallback }
  }
  if (!isRecord(stored)) return { status: 'corrupt', data: fallback }

  const saved: Playlist[] = []
  const usedIds = new Set(playlists.map((playlist) => playlist.id))
  let valid = true

  function readIds(value: unknown, allowed: Set<string>) {
    const ids = knownIds(value, allowed)
    if (!Array.isArray(value) || ids.length !== value.length) valid = false
    return ids
  }

  if (Array.isArray(stored.playlists)) {
    for (const entry of stored.playlists) {
      if (!isRecord(entry) || typeof entry.id !== 'string' || !/^user-[a-z0-9-]+$/.test(entry.id)
        || usedIds.has(entry.id) || typeof entry.name !== 'string'
        || playlistNameError(entry.name, [...playlists, ...saved])) {
        valid = false
        continue
      }

      saved.push({ id: entry.id, name: entry.name.trim(), songIds: readIds(entry.songIds, catalogSongIds) })
      usedIds.add(entry.id)
    }
  } else {
    valid = false
  }

  const collectionIds = new Set([
    ...albums.map((album) => `album:${album.id}`),
    ...[...playlists, ...saved].map((playlist) => `playlist:${playlist.id}`),
  ])
  const data: LibraryData = {
    playlists: saved,
    likedSongIds: readIds(stored.likedSongIds, catalogSongIds),
    favoriteCollectionIds: readIds(stored.favoriteCollectionIds, collectionIds),
  }

  // Usable entries can still be viewed. Saving this partial view would erase the rest.
  return { status: valid ? 'ready' : 'corrupt', data }
}

export interface LibrarySnapshot {
  raw: string | null
  status: 'ready' | 'corrupt' | 'unavailable'
  data: LibraryData
}

export function readLibrary(previous?: LibrarySnapshot): LibrarySnapshot {
  try {
    const raw = localStorage.getItem(libraryKey)
    if (previous && previous.status !== 'unavailable' && previous.raw === raw) return previous
    return { raw, ...parseLibrary(raw, previous?.data ?? emptyLibrary) }
  } catch {
    if (previous?.status === 'unavailable') return previous
    return { raw: previous?.raw ?? null, status: 'unavailable', data: previous?.data ?? emptyLibrary }
  }
}

export function writeLibrary(data: LibraryData): LibrarySnapshot {
  const raw = JSON.stringify(data)
  localStorage.setItem(libraryKey, raw)
  return { raw, status: 'ready', data }
}
