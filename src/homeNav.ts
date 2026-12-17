import gsap from 'gsap'
import { ScrollToPlugin } from 'gsap/ScrollToPlugin'
import { NAV_HEIGHT, distanceAtStop, mapLayout } from './stations'
import { heroSize } from './viewport'

gsap.registerPlugin(ScrollToPlugin)

// Places on the homepage the site nav can take you to.
export type HomeTarget = 'top' | 'case-studies' | 'writing' | 'about'

// Where a nav link should land, in page scroll. On the homepage scrolling
// rides the line, so Case Studies is the scroll that brings the train to the
// first station.
function targetY(target: HomeTarget) {
  if (target === 'top') return 0
  if (target === 'case-studies') {
    const { points } = mapLayout(document.documentElement.clientWidth, heroSize.get())
    return distanceAtStop(points, 1)
  }
  const section = document.getElementById(target)
  if (!section) return window.scrollY
  // Clear of the nav, which sits over the top of the page.
  return section.getBoundingClientRect().top + window.scrollY - NAV_HEIGHT
}

/** Scroll the homepage to a place: smoothly, or at once. */
export function scrollHome(target: HomeTarget, { instant = false } = {}) {
  const y = targetY(target)
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  gsap.to(window, {
    scrollTo: y,
    duration:
      instant || reduceMotion
        ? 0
        : 0.6 + Math.min(1.2, Math.abs(y - window.scrollY) / 1500),
    ease: 'power2.inOut',
    autoKill: true,
    overwrite: true,
  })
}

// A link followed from another page lands once the homepage has opened.
let pending: HomeTarget | null = null
export const requestHomeScroll = (target: HomeTarget) => {
  pending = target
}
export const pendingHomeScroll = () => pending
export const clearHomeScroll = () => {
  pending = null
}
