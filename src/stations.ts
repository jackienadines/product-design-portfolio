// The line has two layouts:
//  - map:   the full-screen transit map on the homepage
//  - strip: a straight line docked at the top of a case study, like the stop
//           diagram above a train's doors
// The map morphs between them, so both layouts share the same list of points.
//
// To add a stop: add a point with a `stop` here and a matching case study below.

export type Point = { x: number; y: number }
type LinePoint = Point & { stop?: string }

export const MAP_VIEW = { width: 1000, height: 600 }
// The strip is laid out in real pixels: its width is the space available on
// screen, so its text and dots stay the same size on any screen.
export const STRIP_HEIGHT = 60 // keep in step with --strip-height in index.css
const STRIP_Y = 20
const STRIP_MARGIN = 60

export const HOME = 'home'

const line: LinePoint[] = [
  { x: 120, y: 460, stop: HOME },
  { x: 260, y: 460 },
  { x: 380, y: 340 },
  { x: 520, y: 340, stop: 'case-study-one' },
  { x: 620, y: 340 },
  { x: 740, y: 220 },
  { x: 880, y: 220, stop: 'case-study-two' },
]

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
]

export const findCaseStudy = (slug?: string) =>
  caseStudies.find((c) => c.slug === slug)

export type Station = { stop: string; label: string; color: string }

export const stations: Station[] = [
  { stop: HOME, label: 'Home', color: '#16141a' },
  ...caseStudies.map((c) => ({ stop: c.slug, label: c.station, color: c.color })),
]

// ---------- Geometry ----------

const stopIndexes = line.flatMap((p, i) => (p.stop ? [i] : []))
const stopIndex = (stop: string) => line.findIndex((p) => p.stop === stop)

function measure(points: Point[]) {
  const segments = points
    .slice(1)
    .map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y))
  const distanceAt = points.map((_, i) =>
    segments.slice(0, i).reduce((a, b) => a + b, 0),
  )
  return { segments, distanceAt }
}

const mapPoints: Point[] = line.map(({ x, y }) => ({ x, y }))

// In the strip, stops are evenly spaced and the corners between them are laid
// flat in proportion to how far along that stretch of track they were.
const mapMeasure = measure(mapPoints)
const stripPoints = (width: number): Point[] =>
  line.map((_, i) => {
    const spacing = (width - STRIP_MARGIN * 2) / (stopIndexes.length - 1)
    const nextStop = stopIndexes.findIndex((s) => s >= i)
    if (stopIndexes[nextStop] === i) {
      return { x: STRIP_MARGIN + nextStop * spacing, y: STRIP_Y }
    }
    const a = stopIndexes[nextStop - 1]
    const b = stopIndexes[nextStop]
    const d = mapMeasure.distanceAt
    const t = (d[i] - d[a]) / (d[b] - d[a])
    return { x: STRIP_MARGIN + (nextStop - 1 + t) * spacing, y: STRIP_Y }
  })

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** The line's points partway between map (t = 0) and strip (t = 1). */
export function pointsAt(t: number, stripWidth: number): Point[] {
  const strip = stripPoints(stripWidth)
  return mapPoints.map((p, i) => ({
    x: lerp(p.x, strip[i].x, t),
    y: lerp(p.y, strip[i].y, t),
  }))
}

export const viewAt = (t: number, stripWidth: number) => ({
  width: lerp(MAP_VIEW.width, stripWidth, t),
  height: lerp(MAP_VIEW.height, STRIP_HEIGHT, t),
})

export const pathFor = (points: Point[]) =>
  points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')

export const stopDistance = (points: Point[], stop: string) =>
  measure(points).distanceAt[stopIndex(stop)]

export const stopPoint = (points: Point[], stop: string) =>
  points[stopIndex(stop)]

export function pointAtDistance(points: Point[], d: number): Point {
  const { segments, distanceAt } = measure(points)
  for (let i = 1; i < points.length; i++) {
    if (d <= distanceAt[i] || i === points.length - 1) {
      const a = points[i - 1]
      const b = points[i]
      const t = Math.min(1, Math.max(0, (d - distanceAt[i - 1]) / segments[i - 1]))
      return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) }
    }
  }
  return points[0]
}

export { lerp }
