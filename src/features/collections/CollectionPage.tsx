import { useRef, useState } from 'react'
import type { Playlist } from '../../types/music'
import { PageContainer } from '../../components/layout/PageContainer'
import { songs } from '../../data/homeCatalog'
import type { albums, playlists } from '../../data/homeCatalog'
import { formatTime } from '../../utils/formatTime'
import { AlbumArtwork } from '../home/AlbumArtwork'
import { FavoriteButton, HomeIcon, PlayButton } from '../home/HomeControls'
import type { usePreviewPlayer } from '../home/usePreviewPlayer'
import { AlbumSave } from '../library/AlbumSave'
import { PlaylistArtwork } from '../library/PlaylistArtwork'
import { PlaylistActions } from '../library/PlaylistActions'
import { useLibrary } from '../library/libraryContext'
import { TrackList } from './TrackList'

type CollectionPlaylist = Playlist & Partial<Pick<(typeof playlists)[number], 'description' | 'theme'>>
type Collection = (typeof albums)[number] | CollectionPlaylist

export function CollectionPage({ collection, editablePlaylist, player, favorite, onFavorite, returnRoute }: {
  collection: Collection
  editablePlaylist?: Playlist
  player: ReturnType<typeof usePreviewPlayer>
  favorite: boolean
  onFavorite: () => void
  returnRoute: { path: string; title: string }
}) {
  const { removePlaylistTrack } = useLibrary()
  const [message, setMessage] = useState('')
  const trackHeading = useRef<HTMLHeadingElement>(null)
  const tracks = collection.songIds.flatMap((id) => songs.filter((song) => song.id === id))
  const orderedIds = tracks.map((song) => song.id)
  const count = `${tracks.length} ${tracks.length === 1 ? 'track' : 'tracks'}`
  const duration = tracks.reduce((total, song) => total + song.durationSeconds, 0)
  const album = 'title' in collection ? collection : undefined
  const playlist = 'name' in collection ? collection : undefined
  const title = album?.title ?? playlist?.name ?? ''
  const theme = playlist?.theme ?? 'library'
  const description = playlist?.description

  const artwork = album ? <AlbumArtwork album={album} /> : editablePlaylist ? (
    <PlaylistArtwork playlistId={editablePlaylist.id} className="collection-playlist-art" />
  ) : (
    <div className={`collection-playlist-art playlist--${theme}`} aria-hidden="true">
      <span>{playlist?.name}</span>
    </div>
  )

  return (
    <PageContainer
      title={title}
      className={`collection-page collection-page--${album ? 'album' : 'playlist'}`}
      aboveHeading={
        <div className="collection-page-toolbar">
          <a className="button" href={`#${returnRoute.path}`}
            aria-label={`Back to ${returnRoute.title}`}>
            <HomeIcon icon="back" />
          </a>
          <span>{album ? 'Album Details' : editablePlaylist ? 'My Playlist' : 'Playlist Details'}</span>
        </div>
      }
      artwork={artwork}
      headerDetails={(
        <>
          {album && <p className="collection-description">{album.artistName}</p>}
          <p className="collection-meta">
            {album?.releaseYear && <><span>{album.releaseYear}</span> · </>}
            {count}
            {tracks.length > 0 && <> · {formatTime(duration)} total</>}
          </p>
          <div className="collection-actions">
            <PlayButton
              text="Play"
              label={`Play ${title} preview`}
              disabled={!tracks.length}
              onClick={() => player.start(orderedIds, { shuffle: false })}
            />
            <button
              type="button"
              className="button collection-shuffle"
              disabled={tracks.length < 2}
              aria-label={`Shuffle ${title}`}
              onClick={() => player.shuffleCollection(orderedIds)}
            >
              <HomeIcon icon="shuffle" />
            </button>
            {album ? <AlbumSave album={album} /> : <FavoriteButton label={`Favorite ${title}`} pressed={favorite} onClick={onFavorite} />}
          </div>
          {description && (
            <div className="playlist-description">
              <h2>Description</h2>
              <p>{description}</p>
            </div>
          )}
        </>
      )}
    >
      <section className={editablePlaylist ? 'collection-tracks collection-tracks--editable' : 'collection-tracks'} aria-labelledby="collection-tracks">
        <div className="collection-tracks-heading">
          <h2 ref={trackHeading} tabIndex={-1} className="home-section-title" id="collection-tracks">Tracks ({tracks.length})</h2>
          {editablePlaylist && <PlaylistActions playlist={editablePlaylist} onSave={setMessage} />}
        </div>
        {tracks.length > 0 && (
          <div className="collection-track-headings" aria-hidden="true">
            <span>#</span><span>Title</span>{playlist && <span className="collection-album-heading">Album</span>}
            <span className="collection-duration-heading"><HomeIcon icon="clock" />Duration</span>
          </div>
        )}
        {tracks.length ? (
          <TrackList
            songs={tracks}
            currentId={player.track.id}
            onPlay={(song) => player.start(orderedIds, { trackId: song.id })}
            artwork
            detailsColumn={playlist ? 'album' : undefined}
            showFavorites
            actions={editablePlaylist ? (song) => (
              <button type="button" className="library-icon-button" aria-label={`Remove ${song.title} from playlist`} onClick={() => {
                const result = removePlaylistTrack(editablePlaylist.id, song.id)
                setMessage(result.ok ? `Removed ${song.title}.` : '')
                if (result.ok) trackHeading.current?.focus()
              }}>
                <HomeIcon icon="close" />
              </button>
            ) : undefined}
            linkAlbums={Boolean(playlist)}
            numbered
          />
        ) : <p className="collection-empty">{editablePlaylist
          ? 'This playlist is empty. Use Add songs to get started.'
          : `This ${album ? 'album' : 'playlist'} has no tracks in the local catalog.`}</p>}
        {editablePlaylist && <p className="library-status" role="status">{message}</p>}
      </section>
    </PageContainer>
  )
}
