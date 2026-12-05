import { useRef } from 'react'
import { routes } from '../../app/router'
import { playlistPath } from '../../data/homeCatalog'
import type { Playlist } from '../../types/music'
import { AlbumCard } from '../home/AlbumCard'
import { HomeIcon, PlayButton } from '../home/HomeControls'
import type { usePreviewPlayer } from '../home/usePreviewPlayer'
import { PlaylistArtwork } from './PlaylistArtwork'
import { DeletePlaylistAction, PlaylistNameAction } from './PlaylistActions'
import type { LibraryCollection, LibraryView } from './libraryCollections'

function PlaylistMenu({ playlist, onRename }: { playlist: Playlist; onRename: (feedback: string) => void }) {
  const trigger = useRef<HTMLElement>(null)

  return (
    <details className="library-card-menu"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || event.target instanceof Element && event.target.closest('dialog')) return
        event.preventDefault()
        event.currentTarget.open = false
        trigger.current?.focus()
      }}
    >
      <summary ref={trigger} aria-label={`Actions for ${playlist.name}`}><HomeIcon icon="more" /></summary>
      <div className="library-card-menu-actions">
        <PlaylistNameAction playlist={playlist} onSave={onRename} />
        <DeletePlaylistAction playlist={playlist} />
      </div>
    </details>
  )
}

export function LibraryCards({ items, view, player, onRename, onCreate, category }: {
  items: LibraryCollection[]
  view: LibraryView
  player: ReturnType<typeof usePreviewPlayer>
  onRename: (feedback: string) => void
  onCreate?: (feedback: string) => void
  category?: 'playlists' | 'albums'
}) {
  return (
    <ul className={`library-cards library-cards--${view}${category ? ` library-${category}` : ' library-overview-cards'}`} role="list">
      {items.map((entry) => {
        if (entry.type === 'album') {
          return <AlbumCard key={`album:${entry.id}`} album={entry.album} onPlay={() => player.start(entry.album.songIds)} />
        }
        if (entry.type === 'playlist') {
          const { playlist } = entry
          return (
            <li key={playlist.id} className="library-playlist-card">
              <a href={`#${playlistPath(playlist.id)}`}>
                <PlaylistArtwork playlistId={playlist.id} className="library-card-art" />
                <span className="library-card-copy">
                  <strong>{playlist.name}</strong>
                  <small>{playlist.songIds.length} {playlist.songIds.length === 1 ? 'track' : 'tracks'}</small>
                </span>
              </a>
              <PlaylistMenu playlist={playlist} onRename={onRename} />
            </li>
          )
        }
        const count = entry.tracks.length
        return (
          <li key={entry.id} className="library-liked-card">
            <a className="library-liked" href={`#${routes.liked.path}`}>
              <span className="library-card-art library-card-art--liked" aria-hidden="true"><HomeIcon icon="heart" /></span>
              <span className="library-card-copy">
                <strong>Liked Songs</strong>
                <small>{count} {count === 1 ? 'song' : 'songs'} saved</small>
              </span>
            </a>
            {count > 0 && (
              <PlayButton label="Preview liked songs" onClick={() => player.start(entry.tracks.map((song) => song.id))} />
            )}
          </li>
        )
      })}
      {onCreate && (
        <li className="library-create-card">
          <span aria-hidden="true"><HomeIcon icon="add" /></span>
          <PlaylistNameAction onSave={onCreate} />
        </li>
      )}
    </ul>
  )
}
