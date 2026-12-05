import { useId, useRef, useState } from 'react'
import { PageContainer } from '../../components/layout/PageContainer'
import { songs } from '../../data/homeCatalog'
import type { Song } from '../../types/music'
import { TrackList } from '../collections/TrackList'
import { PlayButton } from '../home/HomeControls'
import type { usePreviewPlayer } from '../home/usePreviewPlayer'
import { LibraryCards } from './LibraryCards'
import { getSavedMusic, libraryTabs, organizeMusic } from './libraryCollections'
import type { LibraryCollection, LibrarySort, LibraryTab, LibraryView } from './libraryCollections'
import { LibraryControls } from './LibraryControls'
import { PlaylistNameAction } from './PlaylistActions'
import { useLibrary } from './libraryContext'
import './library.css'

type Player = ReturnType<typeof usePreviewPlayer>

const defaultViews: Record<LibraryTab, LibraryView> = {
  All: 'grid', Playlists: 'grid', Albums: 'grid', Artists: 'grid', Songs: 'list',
}

export function LibraryPage({ player, initialTab = 'All' }: { player: Player; initialTab?: LibraryTab }) {
  const library = useLibrary()
  const [tab, setTab] = useState(initialTab)
  const [queries, setQueries] = useState<Partial<Record<LibraryTab, string>>>({})
  const [sorts, setSorts] = useState<Partial<Record<LibraryTab, LibrarySort>>>({})
  const [views, setViews] = useState(defaultViews)
  const [message, setMessage] = useState('')
  const collectionsHeading = useRef<HTMLHeadingElement>(null)
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const id = useId()
  const { playlists, savedAlbums, savedSongs } = getSavedMusic(library)
  const artistSort = tab === 'All' || tab === 'Albums' || tab === 'Songs'
  const query = queries[tab] ?? ''
  const sort = sorts[tab] ?? 'recent'
  const view = views[tab]
  const isSearching = query.trim() !== ''
  const filteredSongs = organizeMusic(savedSongs, query, sort).map(({ song }) => song)
  const collections: LibraryCollection[] = [
    { type: 'liked', id: 'liked-songs', title: 'Liked Songs', tracks: savedSongs.map(({ song }) => song) },
    ...playlists,
    ...savedAlbums,
  ]
  const entries = organizeMusic(tab === 'Playlists' ? playlists : tab === 'Albums' ? savedAlbums : collections, query, sort)

  return (
    <PageContainer
      title="Library"
      className="library-page library-dashboard"
      headerDetails={<p className="library-subtitle">{tab === 'All' ? 'Everything you’ve saved, all in one place.' : 'Your music collection'}</p>}
      headerActions={<div className="library-actions"><PlaylistNameAction onSave={setMessage} /></div>}
    >
      <p className="library-status" role="status">{message}</p>
      <LibraryControls query={query} setQuery={(value) => setQueries((current) => ({ ...current, [tab]: value }))}
        sort={sort} setSort={(value) => setSorts((current) => ({ ...current, [tab]: value }))}
        view={view} setView={(value) => setViews((current) => ({ ...current, [tab]: value }))}
        artistSort={artistSort} category={tab}
        tabs={<div className="library-tabs" role="tablist" aria-label="Library categories">
          {libraryTabs.map((label, index) => (
            <button
              key={label}
              ref={(node) => { tabRefs.current[index] = node }}
              id={`${id}-${label}`}
              type="button"
              role="tab"
              aria-selected={label === tab}
              aria-controls={`${id}-panel`}
              tabIndex={label === tab ? 0 : -1}
              onClick={() => setTab(label)}
              onKeyDown={(event) => {
                const positions: Record<string, number> = {
                  ArrowRight: (index + 1) % libraryTabs.length,
                  ArrowLeft: (index + libraryTabs.length - 1) % libraryTabs.length,
                  Home: 0,
                  End: libraryTabs.length - 1,
                }
                const next = positions[event.key]
                if (typeof next !== 'number') return
                event.preventDefault()
                setTab(libraryTabs[next])
                tabRefs.current[next]?.focus()
              }}
            >{label}</button>
          ))}
        </div>} />
      <div className="library-content" id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-${tab}`} tabIndex={0}>
        {tab === 'All' && (
          <>
            <section aria-labelledby={`${id}-collections`}>
              <h2 id={`${id}-collections`} ref={collectionsHeading} tabIndex={-1} className="home-section-title">Your collections</h2>
              {entries.length > 0 && <LibraryCards items={entries} view={view} player={player} onRename={setMessage} />}
              {entries.length === 0 && filteredSongs.length === 0 && <NoMatches />}
              {!isSearching && playlists.length === 0 && savedAlbums.length === 0 && savedSongs.length === 0 && (
                <div className="library-empty library-playlist-empty">
                  <p>Start your collection by liking a song, saving an album, or creating a playlist.</p>
                  <PlaylistNameAction onSave={(feedback) => {
                    setMessage(feedback)
                    requestAnimationFrame(() => collectionsHeading.current?.focus())
                  }} />
                </div>
              )}
            </section>
            {filteredSongs.length > 0 && (
              <section aria-labelledby={`${id}-recent`}>
                <div className="library-section-heading">
                  <h2 id={`${id}-recent`} className="home-section-title">{sort === 'recent' ? 'Recently saved songs' : 'Saved songs'}</h2>
                  <button type="button" onClick={() => {
                    setTab('Songs')
                    tabRefs.current[libraryTabs.indexOf('Songs')]?.focus()
                  }}>View all</button>
                </div>
                <SavedSongList player={player} tracks={filteredSongs.slice(0, 5)} view="list" detailsColumn="album" />
              </section>
            )}
          </>
        )}
        {tab === 'Playlists' && (
          <section aria-labelledby="your-playlists">
            <h2 className="home-section-title" id="your-playlists">Your playlists ({playlists.length})</h2>
            {!entries.length && (isSearching ? <NoMatches /> : <p className="library-empty">Create a playlist to keep your favorite tracks together.</p>)}
            <LibraryCards items={entries} view={view} player={player} onRename={setMessage}
              onCreate={setMessage} category="playlists" />
          </section>
        )}
        {tab === 'Albums' && (
          <section>
            <h2 className="home-section-title">Your albums ({savedAlbums.length})</h2>
            {entries.length ? (
              <LibraryCards items={entries} view={view} player={player} onRename={setMessage} category="albums" />
            ) : isSearching ? <NoMatches /> : <p className="library-empty">Use Save album on an album card or detail page to add it here.</p>}
          </section>
        )}
        {tab === 'Artists' && (
          <section>
            <h2 className="home-section-title">Your artists</h2>
            <p className="library-empty">Artist following isn’t available yet. Saved albums and songs are in their own tabs.</p>
          </section>
        )}
        {tab === 'Songs' && (
          <section className="library-songs-tab">
            <h2 className="home-section-title">Your songs ({savedSongs.length})</h2>
            {isSearching && filteredSongs.length === 0 ? <NoMatches /> : (
              <SavedSongList player={player} tracks={filteredSongs} view={view} detailsColumn="album" />
            )}
          </section>
        )}
      </div>
    </PageContainer>
  )
}

function NoMatches() {
  return <p className="library-empty" role="status">No matches. Try a different search or clear the search field.</p>
}

export function LikedSongsPage({ player }: { player: Player }) {
  const { likedSongIds } = useLibrary()
  const tracks = likedSongIds.flatMap((id) => songs.filter((song) => song.id === id))

  return (
    <PageContainer title="Liked Songs" className="library-page">
      <div className="library-actions">
        <PlayButton text="Play all" label="Play all liked songs" disabled={!likedSongIds.length} onClick={() => player.start(likedSongIds, { shuffle: false })} />
      </div>
      <SavedSongList player={player} tracks={tracks} view="list" />
    </PageContainer>
  )
}

function SavedSongList({ player, tracks, view, detailsColumn = 'artist' }: {
  player: Player
  tracks: Song[]
  view: LibraryView
  detailsColumn?: 'album' | 'artist'
}) {
  return tracks.length ? (
    <div className={`library-song-list library-song-list--${view} library-song-list--${detailsColumn}`}>
      {view === 'list' && (
        <div className="library-song-headings" aria-hidden="true">
          <span>#</span><span>Title</span><span>{detailsColumn === 'album' ? 'Album' : 'Artist'}</span><span>Duration</span>
        </div>
      )}
      <TrackList
        songs={tracks}
        currentId={player.track.id}
        onPlay={(song) => player.start(tracks.map((item) => item.id), { trackId: song.id })}
        linkAlbums
        showFavorites
        artwork
        detailsColumn={view === 'list' ? detailsColumn : undefined}
        numbered
      />
    </div>
  ) : <p className="library-empty">Like a song using its heart button to add it to this collection.</p>
}
