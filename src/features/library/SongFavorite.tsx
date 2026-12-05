import { FavoriteButton } from '../home/HomeControls'
import type { Song } from '../../types/music'
import { useLibrary } from './libraryContext'

export function SongFavorite({ song }: { song: Song }) {
  const { likedSongIds, toggleSong, reportSaveError } = useLibrary()
  const liked = likedSongIds.includes(song.id)

  return (
    <FavoriteButton label={`Favorite ${song.title}`} pressed={liked} onClick={() => {
      const result = toggleSong(song.id)
      if (!result.ok) reportSaveError(`Couldn’t ${liked ? 'unlike' : 'like'} “${song.title}”. ${result.error}`)
    }} />
  )
}
