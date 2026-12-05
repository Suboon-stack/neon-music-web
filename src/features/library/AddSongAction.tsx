import { useId, useState } from 'react'
import type { Song } from '../../types/music'
import { HomeIcon } from '../home/HomeControls'
import { LibraryDialog } from './LibraryDialog'
import { useLibrary } from './libraryContext'

function ChoosePlaylist({ song, close }: { song: Song; close: () => void }) {
  const { playlists, addPlaylistTracks } = useLibrary()
  const [selected, setSelected] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const id = useId()
  const available = playlists.filter((playlist) => !playlist.songIds.includes(song.id))
  const destination = available.find((playlist) => playlist.id === selected)

  return (
    <form onSubmit={(event) => {
      event.preventDefault()
      if (!destination) return
      const result = addPlaylistTracks(destination.id, [song.id])
      if (!result.ok) {
        setError(result.error)
        return
      }
      setError('')
      setSelected('')
      setMessage(`Added to ${destination.name}.`)
    }}>
      {available.length ? (
        <>
          <label htmlFor={id}>Playlist for {song.title}</label>
          <select id={id} value={selected} onChange={(event) => setSelected(event.currentTarget.value)}>
            <option value="">Choose a playlist</option>
            {available.map((playlist) => <option key={playlist.id} value={playlist.id}>{playlist.name}</option>)}
          </select>
        </>
      ) : <p>{playlists.length ? 'This song is already in all your playlists.' : 'Create a playlist in Library to add this song.'}</p>}
      {error && <p role="alert" className="library-error">{error}</p>}
      <p role="status">{message}</p>
      <div className="library-dialog-actions">
        <button type="button" className="button button--secondary" onClick={close}>{message || !available.length ? 'Done' : 'Cancel'}</button>
        {available.length > 0 && <button type="submit" className="button button--primary" disabled={!destination}>Add song</button>}
      </div>
    </form>
  )
}

export function AddSongAction({ song }: { song: Song }) {
  return (
    <LibraryDialog label={`Add ${song.title} to a playlist`} title="Add to playlist" icon={<HomeIcon icon="add" />}>
      {(close) => <ChoosePlaylist song={song} close={close} />}
    </LibraryDialog>
  )
}
