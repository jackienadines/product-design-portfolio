// The line has two layouts:
//  - map:   on the homepage, dropping from the hero and running off the right
//           edge of the screen. Scrolling rides the train along it.
//  - strip: a straight line docked at the top of a case study, like the stop
//           diagram above a train's doors
// The map morphs between them, so both layouts share the same list of points.
// Both are laid out in real pixels, so text and dots stay the same size on any
// screen.
//
// To add a stop: add a case study below. The map gives it a station.

export type Point = { x: number; y: number }

export const HOME = 'home'

export type CaseStudy = {
  slug: string
  station: string // label on the map
  title: string
  summary: string
  color: string
}

export const caseStudies: CaseStudy[] = [
  {
    slug: 'case-study-one',
    station: 'First Street',
    title: 'Case study one',
    summary: 'A placeholder for your first case study.',
    color: '#e4572e',
  },
  {
    slug: 'case-study-two',
    station: 'Second Avenue',
    title: 'Case study two',
    summary: 'A placeholder for your second case study.',
    color: '#2e86ab',
  },
  {
    slug: 'case-study-three',
    station: 'Third Junction',
    title: 'Case study three',
    summary: 'A placeholder for your third case study.',
    color: '#3f9b5a',
  },
  {
    slug: 'case-study-four',
    station: 'Fourth Crossing',
    title: 'Case study four',
    summary: 'A placeholder for your fourth case study.',
    color: '#e0a526',
  },
]

export const findCaseStudy = (slug?: string) =>
  caseStudies.find((c) => c.slug === slug)

export type Station = { stop: string; label: string; color: string }

export const stations: Station[] = [
  { stop: HOME, label: 'Home', color: '#16141a' },
  ...caseStudies.map((c) => ({ stop: c.slug, label: c.station, color: c.color })),
]

/** A station's place on the line: 0 is Home, 1 the first case study, and so on. */
export const stopNumber = (stop: string) => stations.findIndex((s) => s.stop === stop)

// ---------- Layout ----------

export const MAX_WIDTH = 1100
export const SIDE_PADDING = 24
export const STRIP_HEIGHT = 60 // keep in step with --strip-height in index.css
// The site nav, fixed over the top of every page: the map and strip sit below it.
export const NAV_HEIGHT = 56 // keep in step with --nav-height in index.css
const STRIP_Y = 20
const STRIP_MARGIN = 60
// The corner where the line turns from dropping to running east.
const BEND = 80

// The map's points: Home, the two ends of the bend, then one per case study.
// Which of them are stations:
const FIRST_STATION_POINT = 3
const STATION_POINTS = [
  0,
  ...caseStudies.map((_, i) => FIRST_STATION_POINT + i),
]

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const clamp = (x: number, min: number, max: number) =>
  Math.min(max, Math.max(min, x))

export type MapLayout = {
  /** The map's points, in pixels from the top left of the screen before scrolling. */
  points: Point[]
  /** The content column the hero and the strip share. */
  column: { left: number; width: number }
  heroHeight: number
  /** How far apart the stations are along the track. */
  gap: number
  /** Where the train sits on screen while the map scrolls past it. */
  rider: Point
  /** How far the map can scroll before it stops and the train rides on alone. */
  maxCamera: Point
  /** From Home to the end of the line: how far the page scrolls to ride it. */
  length: number
}

// Space between the nav and the hero, and between the hero and Home's dot.
const HERO_TOP = 40
const HERO_BOTTOM = 4

/**
 * Lays out the map for a screen this wide. `heroContent` is the height of the
 * hero's text as rendered: the hero is that plus a little room above, and Home
 * sits just below it.
 */
export function mapLayout(viewportWidth: number, heroContent: number): MapLayout {
  const width = Math.min(MAX_WIDTH, viewportWidth - SIDE_PADDING * 2)
  const column = { left: (viewportWidth - width) / 2, width }
  const heroHeight = HERO_TOP + heroContent + HERO_BOTTOM
  // Home sits just under the hero, at its left edge. The line drops as far as
  // Home is from the top of the screen, so by the time the train reaches the
  // track the hero has scrolled away and the track runs where Home was.
  const x = column.left + 20
  const homeY = heroHeight + 40
  const trackY = homeY * 2
  const gap = clamp(viewportWidth * 0.55, 420, 720)
  const points: Point[] = [
    { x, y: homeY },
    { x, y: trackY - BEND },
    { x: x + BEND, y: trackY },
    ...caseStudies.map((_, i) => ({ x: x + BEND + gap * (i + 0.75), y: trackY })),
  ]
  const last = points[points.length - 1]
  return {
    points,
    column,
    heroHeight,
    gap,
    rider: points[0],
    // The map stops once the last station is a little past the middle of the
    // screen: there is nothing beyond it to scroll to.
    maxCamera: { x: Math.max(0, last.x - viewportWidth * 0.6), y: trackY - homeY },
    length: measure(points).distanceAt[points.length - 1],
  }
}

// ---------- Geometry ----------

function measure(points: Point[]) {
  const segments = points
    .slice(1)
    .map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y))
  const distanceAt = points.map((_, i) =>
    segments.slice(0, i).reduce((a, b) => a + b, 0),
  )
  return { segments, distanceAt }
}

// In the strip, stops are evenly spaced and the corners between them are laid
// flat in proportion to how far along that stretch of track they were. Its
// points are measured from the left of the content column.
function stripPoints(map: Point[], width: number): Point[] {
  const d = measure(map).distanceAt
  const spacing = (width - STRIP_MARGIN * 2) / (STATION_POINTS.length - 1)
  return map.map((_, i) => {
    const nextStop = STATION_POINTS.findIndex((s) => s >= i)
    if (STATION_POINTS[nextStop] === i) {
      return { x: STRIP_MARGIN + nextStop * spacing, y: STRIP_Y }
    }
    const a = STATION_POINTS[nextStop - 1]
    const b = STATION_POINTS[nextStop]
    const t = (d[i] - d[a]) / (d[b] - d[a])
    return { x: STRIP_MARGIN + (nextStop - 1 + t) * spacing, y: STRIP_Y }
  })
}

/** The line's points partway between map (t = 0) and strip (t = 1). */
export function pointsAt(t: number, layout: MapLayout): Point[] {
  const strip = stripPoints(layout.points, layout.column.width)
  return layout.points.map((p, i) => ({
    x: lerp(p.x, strip[i].x + layout.column.left, t),
    y: lerp(p.y, strip[i].y, t),
  }))
}

export const pathFor = (points: Point[]) =>
  points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')

export const stopPoint = (points: Point[], stop: string) =>
  points[STATION_POINTS[stopNumber(stop)]]

// Positions along the line are counted in stops (1.5 is halfway from the first
// case study to the second), not in distance: that way the train stays on the
// track while the line morphs underneath it.

export function distanceAtStop(points: Point[], s: number) {
  const d = measure(points).distanceAt
  const i = clamp(Math.floor(s), 0, STATION_POINTS.length - 2)
  return lerp(d[STATION_POINTS[i]], d[STATION_POINTS[i + 1]], s - i)
}

export function stopAtDistance(points: Point[], distance: number) {
  const d = measure(points).distanceAt
  for (let i = 0; i < STATION_POINTS.length - 1; i++) {
    const a = d[STATION_POINTS[i]]
    const b = d[STATION_POINTS[i + 1]]
    if (distance <= b || i === STATION_POINTS.length - 2) {
      return i + clamp((distance - a) / (b - a), 0, 1)
    }
  }
  return 0
}

export function pointAtDistance(points: Point[], d: number): Point {
  const { segments, distanceAt } = measure(points)
  for (let i = 1; i < points.length; i++) {
    if (d <= distanceAt[i] || i === points.length - 1) {
      const a = points[i - 1]
      const b = points[i]
      const t = clamp((d - distanceAt[i - 1]) / segments[i - 1], 0, 1)
      return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) }
    }
  }
  return points[0]
}

export { lerp }
