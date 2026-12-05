import { AppLayout } from '../components/layout/AppLayout'
import { PageContainer } from '../components/layout/PageContainer'
import { Button } from '../components/ui/Button'
import { albumPath, albums, playlistPath, playlists } from '../data/homeCatalog'
import { AuthLayout } from '../features/auth/components/AuthLayout'
import { LoginPage } from '../features/auth/pages/LoginPage'
import { RegisterPage } from '../features/auth/pages/RegisterPage'
import { WelcomePage } from '../features/auth/pages/WelcomePage'
import { CollectionPage } from '../features/collections/CollectionPage'
import { DiscoverPage } from '../features/discover/DiscoverPage'
import { HomePage } from '../features/home/HomePage'
import { MiniPlayer } from '../features/home/MiniPlayer'
import { LibraryPage, LikedSongsPage } from '../features/library/LibraryPage'
import { LibraryContext } from '../features/library/libraryContext'
import { useLocalLibrary } from '../features/library/useLocalLibrary'
import { NowPlayingPage } from '../features/player/NowPlayingPage'
import { usePreviewPlayer } from '../features/home/usePreviewPlayer'
import { routes, useRoute } from './router'
import '../features/home/home.css'
import '../features/discover/discover.css'
import '../features/collections/collections.css'

const collectionSources = [routes.home, routes.discover, routes.library, routes.legacyPlaylists, routes.liked, routes.player]

function MusicShell({ path, title, previousPath }: { path: string; title: string; previousPath?: string }) {
  const player = usePreviewPlayer()
  const library = useLocalLibrary()
  const favorites = library.favoriteCollectionIds
  const toggleFavorite = library.toggleCollection
  const album = albums.find((item) => albumPath(item.id) === path)
  const playlist = playlists.find((item) => playlistPath(item.id) === path)
  const userPlaylist = library.playlists.find((item) => playlistPath(item.id) === path)
  const collection = album ?? playlist ?? userPlaylist
  const isLibrary = path === routes.library.path || path === routes.legacyPlaylists.path
  const missingAlbum = path.startsWith('/albums/')
  const missingPlaylist = path.startsWith('/playlists/')

  let page
  if (path === routes.home.path) {
    page = <HomePage player={player} />
  } else if (path === routes.discover.path) {
    page = <DiscoverPage play={player.start} />
  } else if (isLibrary) {
    page = <LibraryPage player={player} initialTab={path === routes.legacyPlaylists.path ? 'Playlists' : 'All'} />
  } else if (path === routes.liked.path) {
    page = <LikedSongsPage player={player} />
  } else if (collection) {
    const previousAlbum = albums.find((item) => albumPath(item.id) === previousPath)
    const previousPlaylist = playlists.find((item) => playlistPath(item.id) === previousPath)
      ?? library.playlists.find((item) => playlistPath(item.id) === previousPath)
    const previousCollectionTitle = previousAlbum?.title ?? previousPlaylist?.name
    const returnRoute = collectionSources.find((route) => route.path === previousPath)
      ?? (previousPath && previousCollectionTitle ? { path: previousPath, title: previousCollectionTitle } : undefined)
      ?? (userPlaylist ? routes.library : routes.discover)
    const favoriteId = album ? `album:${album.id}` : `playlist:${collection.id}`
    page = (
      <CollectionPage
        collection={collection}
        returnRoute={returnRoute}
        editablePlaylist={userPlaylist}
        player={player}
        favorite={favorites.includes(favoriteId)}
        onFavorite={() => toggleFavorite(favoriteId)}
      />
    )
  } else if (path === routes.player.path) {
    page = <NowPlayingPage player={player} />
  } else {
    page = (
      <PageContainer title={title}>
        <section className="placeholder">
          {missingAlbum && <p>This album is unavailable in the local catalog.</p>}
          {missingPlaylist && <p>This playlist is unavailable in this browser.</p>}
          {!missingAlbum && !missingPlaylist && <p>This screen is planned for a later phase.</p>}
          {missingAlbum && <Button href={`#${routes.discover.path}`}>Back to Discover</Button>}
          {missingPlaylist && <Button href={`#${routes.library.path}`}>Back to Library</Button>}
        </section>
      </PageContainer>
    )
  }

  return (
    <LibraryContext.Provider value={library}>
      <AppLayout activePath={isLibrary ? routes.library.path : path}>
        <div className="music-shell">
          <div className="music-page" key={path}>
            {library.storageError && <p role="alert" className="library-storage-error">{library.storageError}</p>}
            {page}
          </div>
          <MiniPlayer player={player} />
        </div>
      </AppLayout>
    </LibraryContext.Provider>
  )
}

export default function App() {
  const { path, title, layout, previousPath } = useRoute()

  if (path === routes.welcome.path) return <WelcomePage />
  if (path === routes.login.path) return <LoginPage />
  if (path === routes.register.path) return <RegisterPage />

  if (layout === 'entry') {
    return (
      <AuthLayout title={title}>
        <Button href={`#${routes.home.path}`}>Go to Home</Button>
      </AuthLayout>
    )
  }

  return <MusicShell path={path} title={title} previousPath={previousPath} />
}
