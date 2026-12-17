import { useEffect, useState, useSyncExternalStore } from 'react'

// The homepage's scroll position, shared between the page (which owns the
// scroll) and the map (which rides the train along with it). It stops
// changing when the homepage closes, so the map keeps the view it was left at
// while it docks.
let scrollY = 0
const listeners = new Set<() => void>()

export const homeScroll = {
  get: () => scrollY,
  set(next: number) {
    if (next === scrollY) return
    scrollY = next
    listeners.forEach((l) => l())
  },
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
}

// The height of the hero's text as rendered, measured by TransitMap. The
// map's layout hangs from it, so the page and the map both need it.
let heroContent = 240
const heroListeners = new Set<() => void>()
export const heroSize = {
  get: () => heroContent,
  set(next: number) {
    if (next === heroContent) return
    heroContent = next
    heroListeners.forEach((l) => l())
  },
  subscribe(listener: () => void) {
    heroListeners.add(listener)
    return () => {
      heroListeners.delete(listener)
    }
  },
}
export const useHeroSize = () =>
  useSyncExternalStore(heroSize.subscribe, heroSize.get)

// The width leaves out the scrollbar, so the map's pixels match the screen's.
const read = () => ({
  width: document.documentElement.clientWidth,
  height: window.innerHeight,
})

export function useViewport() {
  const [size, setSize] = useState(read)
  useEffect(() => {
    const update = () =>
      setSize((prev) => {
        const next = read()
        return next.width === prev.width && next.height === prev.height ? prev : next
      })
    // The observer catches the scrollbar coming and going, which doesn't
    // fire a resize.
    const observer = new ResizeObserver(update)
    observer.observe(document.documentElement)
    window.addEventListener('resize', update)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [])
  return size
}
