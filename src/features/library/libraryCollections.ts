import { albums, artists, songs } from '../../data/homeCatalog'
import type { Song } from '../../types/music'
import type { LibraryData } from './libraryStorage'

export const libraryTabs = ['All', 'Playlists', 'Albums', 'Artists', 'Songs'] as const
export type LibraryTab = (typeof libraryTabs)[number]
export type LibrarySort = 'recent' | 'title' | 'artist'
export type LibraryView = 'grid' | 'list'

export function getSavedMusic(data: LibraryData) {
  const playlists = [...data.playlists].reverse().map((playlist) => ({
    type: 'playlist' as const, id: playlist.id, title: playlist.name, playlist,
  }))
  const savedAlbums = [...data.favoriteCollectionIds].reverse().flatMap((key) =>
    albums.filter((album) => key === `album:${album.id}`).map((album) => ({
      type: 'album' as const, id: album.id, title: album.title, artist: album.artistName, album,
    })))
  const savedSongs = [...data.likedSongIds].reverse().flatMap((id) =>
    songs.filter((song) => song.id === id).map((song) => ({
      id, title: song.title, artist: artists.find((artist) => artist.id === song.artistId)?.name, song,
    })))
  return { playlists, savedAlbums, savedSongs }
}

type SavedMusic = ReturnType<typeof getSavedMusic>
export type LibraryCollection = SavedMusic['playlists'][number] | SavedMusic['savedAlbums'][number]
  | { type: 'liked'; id: string; title: string; tracks: Song[] }

export function organizeMusic<Item extends { title: string; artist?: string }>(
  items: Item[], query: string, sort: LibrarySort,
) {
  const term = query.trim().toLowerCase()
  const matches = items.filter(({ title, artist }) =>
    title.toLowerCase().includes(term) || artist?.toLowerCase().includes(term))
  if (sort === 'recent') return matches
  return matches.sort((a, b) => {
    if (sort === 'artist') {
      const byArtist = (a.artist ?? a.title).localeCompare(b.artist ?? b.title)
      if (byArtist) return byArtist
    }
    return a.title.localeCompare(b.title)
  })
}
