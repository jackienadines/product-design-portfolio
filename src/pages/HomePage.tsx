import { useEffect } from 'react'
import { mapLayout } from '../stations'
import { homeScroll, useViewport } from '../viewport'

// The map itself is drawn by TransitMap, fixed over the top of the page. This
// page makes the room to scroll through it: one screen's height plus the
// length of the line. Scrolling that far rides the train to the end of the
// line, and from there the page scrolls on to the content below.
export default function HomePage() {
  const viewport = useViewport()
  const { length } = mapLayout(viewport.width, viewport.height)

  useEffect(() => {
    window.scrollTo(0, 0)
    homeScroll.set(0)
    const onScroll = () => homeScroll.set(window.scrollY)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <main className="home">
      <div aria-hidden style={{ height: length + viewport.height }} />
      <section className="home-section">
        <h2>More below the line</h2>
        <p>
          Placeholder for the content under the map: an about section, writing,
          contact details, or whatever comes next.
        </p>
      </section>
    </main>
  )
}
