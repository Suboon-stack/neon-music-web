import { useSyncExternalStore } from 'react'

interface Route {
  path: string
  title: string
  layout: 'entry' | 'app'
}

export const routes = {
  welcome: { path: '/', title: 'Welcome', layout: 'entry' },
  login: { path: '/login', title: 'Log In', layout: 'entry' },
  register: { path: '/register', title: 'Create Account', layout: 'entry' },
  home: { path: '/home', title: 'Home', layout: 'app' },
  discover: { path: '/discover', title: 'Discover', layout: 'app' },
  player: { path: '/now-playing', title: 'Now Playing', layout: 'app' },
  library: { path: '/library', title: 'Library', layout: 'app' },
  liked: { path: '/library/liked-songs', title: 'Liked Songs', layout: 'app' },
  legacyPlaylists: { path: '/playlists', title: 'Library', layout: 'app' },
  settings: { path: '/settings', title: 'Settings', layout: 'app' },
} as const satisfies Record<string, Route>

const notFound: Route = { path: '', title: 'Page Not Found', layout: 'entry' }

function readPath() {
  return window.location.hash.slice(1) || '/'
}

let previousPath: string | undefined

function subscribeToHash(onChange: () => void) {
  function handleHashChange(event: HashChangeEvent) {
    previousPath = new URL(event.oldURL).hash.slice(1) || '/'
    onChange()
  }

  window.addEventListener('hashchange', handleHashChange)
  return () => window.removeEventListener('hashchange', handleHashChange)
}

export function useRoute(): Route & { previousPath?: string } {
  const path = useSyncExternalStore(subscribeToHash, readPath)
  const route = Object.values(routes).find((route) => route.path === path)
  if (route) return { ...route, previousPath }
  if (/^\/albums\/[^/]+$/.test(path)) return { path, title: 'Album unavailable', layout: 'app', previousPath }
  if (/^\/playlists\/[^/]+$/.test(path)) return { path, title: 'Playlist unavailable', layout: 'app', previousPath }
  return notFound
}
