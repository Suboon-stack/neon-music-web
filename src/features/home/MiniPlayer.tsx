import { routes } from '../../app/router'
import { albums, artists } from '../../data/homeCatalog'
import { AlbumArtwork } from './AlbumArtwork'
import { SongFavorite } from '../library/SongFavorite'
import { PlaybackProgress, PlayerControls, VolumeControl } from '../player/PlayerControls'
import type { usePreviewPlayer } from './usePreviewPlayer'

interface MiniPlayerProps {
  player: ReturnType<typeof usePreviewPlayer>
}

export function MiniPlayer({ player }: MiniPlayerProps) {
  const { track } = player
  const album = albums.find((item) => item.id === track.albumId)

  const artist = artists.find((item) => item.id === track.artistId)

  return (
    <section className="mini-player" aria-label="Mini-player">
      <div className="mini-current">
        <a className="mini-track" href={`#${routes.player.path}`} aria-label={`Open Now Playing: ${track.title}${artist ? ` by ${artist.name}` : ''}`}>
          {album && <AlbumArtwork album={album} />}
          <span className="mini-track-text">
            <strong>{track.title}</strong>
            <small>{artist?.name}</small>
            <small className="mini-preview-note">Simulation · No audio</small>
          </span>
        </a>
        <SongFavorite song={track} />
      </div>
      <PlayerControls player={player} />
      <div className="mini-sliders">
        <PlaybackProgress player={player} />
        <VolumeControl player={player} />
      </div>
    </section>
  )
}
