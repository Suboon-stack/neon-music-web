import { useId, useRef, useState } from 'react'
import { albums, artists, songs } from '../../data/homeCatalog'
import type { Playlist } from '../../types/music'
import { formatTime } from '../../utils/formatTime'
import { AlbumArtwork } from '../home/AlbumArtwork'
import { HomeIcon } from '../home/HomeControls'
import { useLibrary } from './libraryContext'

const catalog = songs.map((song) => ({
  song,
  album: albums.find((item) => item.id === song.albumId),
  artist: artists.find((item) => item.id === song.artistId),
}))

export function AddSongsForm({ playlist, close, onSave }: {
  playlist: Playlist
  close: () => void
  onSave: (message: string) => void
}) {
  const { addPlaylistTracks } = useLibrary()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const results = useRef<HTMLDivElement>(null)
  const id = useId()
  const added = new Set(playlist.songIds)
  const pending = selected.filter((songId) => !added.has(songId))
  const term = query.trim().toLowerCase()
  const matches = catalog.filter(({ song, artist, album }) =>
    [song.title, artist?.name, album?.title].some((value) => value?.toLowerCase().includes(term)))

  function updateQuery(value: string) {
    setQuery(value)
    if (results.current) results.current.scrollTop = 0
  }

  return (
    <form className="add-songs-form" onSubmit={(event) => {
      event.preventDefault()
      if (!pending.length) return
      const result = addPlaylistTracks(playlist.id, pending)
      if (!result.ok) {
        setError(result.error)
        return
      }
      onSave(`Added ${pending.length} ${pending.length === 1 ? 'song' : 'songs'}.`)
      close()
    }}>
      <div>
        <label className="add-songs-label" htmlFor={id}>Search songs</label>
        <div className="add-songs-search">
          <HomeIcon icon="search" />
          <input
            ref={input}
            id={id}
            type="search"
            placeholder="Song, artist, or album"
            value={query}
            data-dialog-initial-focus
            onChange={(event) => updateQuery(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return
              if (event.key === 'Enter' || event.key === 'Escape') event.preventDefault()
              if (event.key === 'Escape') close()
            }}
          />
          {query && (
            <button type="button" className="add-songs-clear" aria-label="Clear song search" onClick={() => {
              updateQuery('')
              input.current?.focus()
            }}>
              <HomeIcon icon="close" />
            </button>
          )}
        </div>
      </div>
      <div className="add-songs-summary" role="status">
        <strong>{pending.length} {pending.length === 1 ? 'song' : 'songs'} selected to add</strong>
        <span>{matches.length} {matches.length === 1 ? 'match' : 'matches'}</span>
      </div>
      <div ref={results} className="add-songs-results" role="group" aria-label="Matching songs" tabIndex={0}>
        {matches.length ? matches.map(({ song, artist, album }) => {
          const alreadyAdded = added.has(song.id)
          const titleId = `${id}-${song.id}`
          return (
            <label className="add-songs-row" key={song.id}>
              <input
                type="checkbox"
                aria-labelledby={titleId}
                checked={alreadyAdded || pending.includes(song.id)}
                disabled={alreadyAdded}
                onChange={(event) => {
                  const checked = event.currentTarget.checked
                  setSelected((items) => checked ? [...items, song.id] : items.filter((item) => item !== song.id))
                }}
              />
              {album ? <AlbumArtwork album={album} /> : (
                <span className="add-songs-art" aria-hidden="true"><HomeIcon icon="music" /></span>
              )}
              <span className="add-songs-track">
                <strong id={titleId}>{song.title}</strong>
                <small>{artist?.name}{album && ` · ${album.title}`}</small>
                {alreadyAdded && <small>Already in playlist</small>}
              </span>
              <span className="add-songs-duration">{formatTime(song.durationSeconds)}</span>
            </label>
          )
        }) : (
          <p className="add-songs-empty">No songs match this search. Try a different title, artist, or album.</p>
        )}
      </div>
      <footer className="add-songs-footer">
        {error && <p role="alert" className="library-error">{error}</p>}
        <div className="library-dialog-actions">
          <button type="button" className="button button--secondary" onClick={close}>Cancel</button>
          <button type="submit" className="button button--primary" disabled={!pending.length}>
            {pending.length ? `Add ${pending.length} ${pending.length === 1 ? 'song' : 'songs'}` : 'Add songs'}
          </button>
        </div>
      </footer>
    </form>
  )
}
