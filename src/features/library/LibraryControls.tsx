import { useRef } from 'react'
import type { ReactNode } from 'react'
import { HomeIcon } from '../home/HomeControls'
import type { LibrarySort, LibraryView } from './libraryCollections'

export function LibraryControls({ query, setQuery, sort, setSort, view, setView, artistSort, category, tabs }: {
  query: string
  setQuery: (query: string) => void
  sort: LibrarySort
  setSort: (sort: LibrarySort) => void
  view: LibraryView
  setView: (view: LibraryView) => void
  artistSort: boolean
  category: string
  tabs: ReactNode
}) {
  const input = useRef<HTMLInputElement>(null)
  if (category === 'Artists') return <>{tabs}</>

  return (
    <div className={category === 'All' ? 'library-toolbar library-toolbar--overview' : 'library-toolbar'}>
      {tabs}
      <div className="library-search">
        <HomeIcon icon="search" />
        <input ref={input} type="search" aria-label="Search Library" placeholder={category === 'All' ? 'Search your library' : `Search ${category.toLowerCase()}`}
          value={query} onChange={(event) => setQuery(event.currentTarget.value)} />
        {query && (
          <button type="button" aria-label="Clear library search" onClick={() => {
            setQuery('')
            input.current?.focus()
          }}><HomeIcon icon="close" /></button>
        )}
      </div>
      <select aria-label="Sort Library" value={sort} onChange={(event) => {
        const value = event.currentTarget.value
        if (value === 'recent' || value === 'title' || value === 'artist') setSort(value)
      }}>
        <option value="recent">Recently added</option>
        <option value="title">Alphabetical</option>
        {artistSort && <option value="artist">Artist</option>}
      </select>
      <div className="library-view-switch" role="group" aria-label="Library view">
        <button type="button" aria-label="Grid view" aria-pressed={view === 'grid'} onClick={() => setView('grid')}>
          <HomeIcon icon="grid" />
        </button>
        <button type="button" aria-label="List view" aria-pressed={view === 'list'} onClick={() => setView('list')}>
          <HomeIcon icon="list" />
        </button>
      </div>
    </div>
  )
}
