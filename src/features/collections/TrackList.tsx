import type { ReactNode } from 'react'
import { albumPath, albums, artists } from '../../data/homeCatalog'
import type { Song } from '../../types/music'
import { formatTime } from '../../utils/formatTime'
import { AddSongAction } from '../library/AddSongAction'
import { SongFavorite } from '../library/SongFavorite'
import { AlbumArtwork } from '../home/AlbumArtwork'
import { HomeIcon, PlayButton } from '../home/HomeControls'

export function TrackList({ songs, onPlay, linkAlbums = false, currentId, numbered = false, showFavorites = false, addToPlaylist = false, actions, artwork = false, detailsColumn }: {
  songs: Song[]
  onPlay?: (song: Song) => void
  linkAlbums?: boolean
  currentId?: Song['id']
  numbered?: boolean
  showFavorites?: boolean
  addToPlaylist?: boolean
  artwork?: boolean
  detailsColumn?: 'album' | 'artist'
  actions?: (song: Song) => ReactNode
}) {
  const List = numbered ? 'ol' : 'ul'

  return (
    <List className={actions || addToPlaylist ? 'track-list track-list--editable' : 'track-list'} role="list">
      {songs.map((song, index) => {
        const artist = artists.find((item) => item.id === song.artistId)
        const album = artwork || detailsColumn === 'album' ? albums.find((item) => item.id === song.albumId) : undefined
        const current = song.id === currentId
        return (
          <li key={song.id} aria-current={current ? 'true' : undefined}>
            {numbered && <span className="track-number" aria-hidden="true">{index + 1}</span>}
            {artwork && <span className="track-artwork" aria-hidden="true">
              {album ? <AlbumArtwork album={album} /> : <HomeIcon icon="music" />}
            </span>}
            <div className="track-info">
              {linkAlbums && song.albumId
                ? <a href={`#${albumPath(song.albumId)}`}><strong>{song.title}</strong></a>
                : <strong>{song.title}</strong>}
              <small>{artist?.name}</small>
            </div>
            {detailsColumn && <span className="track-column">{detailsColumn === 'album' ? album?.title ?? '—' : artist?.name}</span>}
            <span className="track-duration">{formatTime(song.durationSeconds)}</span>
            {showFavorites && <SongFavorite song={song} />}
            {onPlay && <PlayButton label={`Play ${song.title} preview`} onClick={() => onPlay(song)} />}
            {addToPlaylist && <AddSongAction song={song} />}
            {actions?.(song)}
          </li>
        )
      })}
    </List>
  )
}
