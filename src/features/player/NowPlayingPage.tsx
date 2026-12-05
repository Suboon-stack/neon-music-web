import { PageContainer } from '../../components/layout/PageContainer'
import { albumPath, albums, artists } from '../../data/homeCatalog'
import { AlbumArtwork } from '../home/AlbumArtwork'
import { HomeIcon } from '../home/HomeControls'
import type { usePreviewPlayer } from '../home/usePreviewPlayer'
import { PlaybackProgress, PlayerControls, VolumeControl } from './PlayerControls'
import { SongFavorite } from '../library/SongFavorite'
import { QueuePanel } from './QueuePanel'
import './player.css'

export function NowPlayingPage({ player }: {
  player: ReturnType<typeof usePreviewPlayer>
}) {
  const { track } = player
  const album = albums.find((item) => item.id === track.albumId)
  const artist = artists.find((item) => item.id === track.artistId)

  return (
    <PageContainer title="Now Playing" className="now-playing">
      <section className="now-playing-card" aria-labelledby="now-playing-track">
        {album?.cover && album.coverText ? <AlbumArtwork album={album} /> : (
          <div className="now-playing-art-fallback" aria-hidden="true"><HomeIcon icon="music" /></div>
        )}
        <div className="now-playing-info">
          <p className="now-playing-simulation">Simulation · No audio</p>
          <div className="now-playing-track">
            <div className="now-playing-metadata">
              <h2 id="now-playing-track">{track.title}</h2>
              <p>{artist?.name ?? 'Unknown artist'}</p>
              {album ? <a href={`#${albumPath(album.id)}`}>{album.title}</a> : <p>No album listed</p>}
            </div>
            <SongFavorite song={track} />
          </div>
          <PlaybackProgress player={player} />
          <PlayerControls player={player} />
          <div className="now-playing-footer">
            <VolumeControl player={player} />
            <QueuePanel player={player} />
          </div>
        </div>
      </section>
    </PageContainer>
  )
}
