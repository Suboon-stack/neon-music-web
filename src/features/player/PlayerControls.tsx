import { formatTime } from '../../utils/formatTime'
import { HomeIcon, PlayButton } from '../home/HomeControls'
import type { usePreviewPlayer } from '../home/usePreviewPlayer'

type Player = ReturnType<typeof usePreviewPlayer>

export function PlayerControls({ player }: { player: Player }) {
  const { isPreviewing, toggle, skip, repeat, toggleRepeat, isShuffled, toggleShuffle } = player

  return (
    <div className="mini-controls">
      <button className="mini-secondary" type="button" aria-label="Shuffle" aria-pressed={isShuffled} onClick={toggleShuffle}><HomeIcon icon="shuffle" /></button>
      <button type="button" aria-label="Previous track" onClick={() => skip(-1)}><HomeIcon icon="previous" /></button>
      <PlayButton label={isPreviewing ? 'Pause preview' : 'Play preview'} paused={!isPreviewing} onClick={toggle} />
      <button type="button" aria-label="Next track" onClick={() => skip(1)}><HomeIcon icon="next" /></button>
      <button className="mini-secondary" type="button" aria-label="Repeat track" aria-pressed={repeat} onClick={toggleRepeat}><HomeIcon icon="repeat" /></button>
    </div>
  )
}

export function PlaybackProgress({ player }: { player: Player }) {
  const { track, elapsed, seek } = player

  return (
    <div className="mini-progress">
      <span aria-hidden="true">{formatTime(elapsed)}</span>
      <input type="range" aria-label="Preview position" aria-valuetext={`${formatTime(elapsed)} of ${formatTime(track.durationSeconds)}`} min={0} max={track.durationSeconds} value={elapsed} onChange={(event) => seek(event.currentTarget.valueAsNumber)} />
      <span aria-hidden="true">{formatTime(track.durationSeconds)}</span>
    </div>
  )
}

export function VolumeControl({ player }: { player: Player }) {
  const { volume, setVolume } = player

  return (
    <div className="mini-volume">
      <HomeIcon icon="volume" />
      <input type="range" aria-label="Preview volume" aria-valuetext={`${volume}%`} min={0} max={100} value={volume} onChange={(event) => setVolume(event.currentTarget.valueAsNumber)} />
    </div>
  )
}
