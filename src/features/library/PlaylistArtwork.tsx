import { HomeIcon } from '../home/HomeControls'
import type { Playlist } from '../../types/music'

const patterns = ['note', 'orbit', 'tiles'] as const

export function PlaylistArtwork({ playlistId, className }: { playlistId: Playlist['id']; className: string }) {
  const hash = [...playlistId].reduce((value, character) => (Math.imul(value, 31) + character.charCodeAt(0)) >>> 0, 0)
  const pattern = patterns[hash % patterns.length]

  return (
    <span className={`${className} playlist-artwork`} data-pattern={pattern} aria-hidden="true">
      {pattern === 'note' && <HomeIcon icon="music" />}
    </span>
  )
}
