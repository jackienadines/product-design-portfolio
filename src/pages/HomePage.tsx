import { useEffect } from 'react'
import { mapLayout } from '../stations'
import { clearHomeScroll, pendingHomeScroll, scrollHome } from '../homeNav'
import { homeScroll, useHeroSize, useViewport } from '../viewport'

// The map itself is drawn by TransitMap, fixed over the top of the page. This
// page makes the room to scroll through it: one screen's height plus the
// length of the line. Scrolling that far rides the train to the end of the
// line, and from there the page scrolls on to the content below.
//
// The room is the map's screen (below the nav) plus the nav's own height:
// that's what lines the content below up with the map's bottom edge as both
// scroll away.
export default function HomePage() {
  const viewport = useViewport()
  const { length } = mapLayout(viewport.width, useHeroSize())

  useEffect(() => {
    window.scrollTo(0, 0)
    homeScroll.set(0)
    // Arriving from a nav link on another page: go straight to its place.
    // It's forgotten only once this has settled, so it survives React
    // running this twice in development.
    const target = pendingHomeScroll()
    if (target) scrollHome(target, { instant: true })
    homeScroll.set(window.scrollY)
    const forget = setTimeout(clearHomeScroll)
    const onScroll = () => homeScroll.set(window.scrollY)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      clearTimeout(forget)
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  return (
    <main className="home">
      <div aria-hidden style={{ height: length + viewport.height }} />
      <section id="writing" className="home-section">
        <h2>Writing</h2>
        <p>Placeholder for selected writing.</p>
      </section>
      <section id="about" className="home-section">
        <h2>About</h2>
        <p>Placeholder for an about section and contact details.</p>
      </section>
    </main>
  )
}
