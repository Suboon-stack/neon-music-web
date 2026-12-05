import { useId, useState } from 'react'
import { routes } from '../../app/router'
import { HomeIcon } from '../home/HomeControls'
import type { Playlist } from '../../types/music'
import { AddSongsForm } from './AddSongsForm'
import { LibraryDialog } from './LibraryDialog'
import { useLibrary } from './libraryContext'
import { maxPlaylistNameLength } from './libraryStorage'

function PlaylistNameForm({ playlist, close, onSave }: {
  playlist?: Playlist
  close: () => void
  onSave?: (message: string) => void
}) {
  const { savePlaylist } = useLibrary()
  const [name, setName] = useState(playlist?.name ?? '')
  const [error, setError] = useState('')
  const inputId = useId()
  const errorId = useId()

  return (
    <form noValidate onSubmit={(event) => {
      event.preventDefault()
      const result = savePlaylist(name, playlist?.id)
      if (!result.ok) {
        setError(result.error)
        event.currentTarget.querySelector('input')?.focus()
        return
      }
      onSave?.(playlist ? 'Playlist renamed.' : 'Playlist created.')
      close()
    }}>
      <label htmlFor={inputId}>Playlist name</label>
      <input
        id={inputId}
        value={name}
        maxLength={maxPlaylistNameLength}
        required
        autoFocus
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        onChange={(event) => {
          setName(event.currentTarget.value)
          setError('')
        }}
      />
      {error && <p id={errorId} role="alert" className="library-error">{error}</p>}
      <div className="library-dialog-actions">
        <button type="button" className="button button--secondary" onClick={close}>Cancel</button>
        <button type="submit" className="button button--primary">{playlist ? 'Save name' : 'Create playlist'}</button>
      </div>
    </form>
  )
}

export function PlaylistNameAction({ playlist, onSave, showIcon }: { playlist?: Playlist; onSave: (message: string) => void; showIcon?: boolean }) {
  const label = playlist ? 'Rename playlist' : 'Create playlist'
  return (
    <LibraryDialog label={label} title={label} primary={!playlist} leadingIcon={showIcon && <HomeIcon icon="edit" />}>
      {(close) => <PlaylistNameForm playlist={playlist} close={close} onSave={onSave} />}
    </LibraryDialog>
  )
}

function DeletePlaylistConfirmation({ playlist, close }: { playlist: Playlist; close: () => void }) {
  const { deletePlaylist } = useLibrary()
  const [error, setError] = useState('')

  function confirmDelete() {
    const result = deletePlaylist(playlist.id)
    if (!result.ok) {
      setError(result.error)
      return
    }
    close()
    window.location.hash = routes.library.path
  }

  return (
    <>
      <p>Delete <strong>{playlist.name}</strong> from this browser? This cannot be undone.</p>
      {error && <p role="alert" className="library-error">{error}</p>}
      <div className="library-dialog-actions">
        <button type="button" className="button button--secondary" onClick={close}>Cancel</button>
        <button type="button" className="button button--primary" onClick={confirmDelete}>Delete playlist</button>
      </div>
    </>
  )
}

export function DeletePlaylistAction({ playlist, showIcon }: { playlist: Playlist; showIcon?: boolean }) {
  return (
    <LibraryDialog label="Delete playlist" title="Delete playlist?" leadingIcon={showIcon && <HomeIcon icon="trash" />}>
      {(close) => <DeletePlaylistConfirmation playlist={playlist} close={close} />}
    </LibraryDialog>
  )
}

export function PlaylistActions({ playlist, onSave }: { playlist: Playlist; onSave: (message: string) => void }) {
  return (
    <div className="library-actions">
      <LibraryDialog label="Add songs" title="Add songs to playlist" dialogClassName="library-dialog--songs" leadingIcon={<HomeIcon icon="add" />} primary>
        {(close) => <AddSongsForm playlist={playlist} close={close} onSave={onSave} />}
      </LibraryDialog>
      <PlaylistNameAction playlist={playlist} onSave={onSave} showIcon />
      <DeletePlaylistAction playlist={playlist} showIcon />
    </div>
  )
}
