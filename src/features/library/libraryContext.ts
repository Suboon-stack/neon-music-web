import { createContext, useContext } from 'react'
import type { useLocalLibrary } from './useLocalLibrary'

export const LibraryContext = createContext<ReturnType<typeof useLocalLibrary> | null>(null)

export function useLibrary() {
  const library = useContext(LibraryContext)
  if (!library) throw new Error('Library controls need the app shell.')
  return library
}
