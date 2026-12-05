import { FavoriteButton } from '../home/HomeControls'
import type { Album } from '../../types/music'
import { useLibrary } from './libraryContext'

export function AlbumSave({ album }: { album: Album }) {
  const { favoriteCollectionIds, toggleCollection, reportSaveError } = useLibrary()
  const id = `album:${album.id}`

  const saved = favoriteCollectionIds.includes(id)

  return (
    <FavoriteButton
      icon="bookmark"
      label={`${saved ? 'Remove saved album' : 'Save album'} ${album.title}`}
      pressed={saved}
      onClick={() => {
        const result = toggleCollection(id)
        if (!result.ok) reportSaveError(`Couldn’t ${saved ? 'remove the bookmark for' : 'bookmark'} “${album.title}”. ${result.error}`)
      }}
    />
  )
}
