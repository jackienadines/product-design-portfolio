import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'motion/react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin'
import {
  HOME,
  STRIP_HEIGHT,
  lerp,
  pathFor,
  pointAtDistance,
  pointsAt,
  stations,
  stopDistance,
  stopPoint,
  viewAt,
} from '../stations'

gsap.registerPlugin(useGSAP, DrawSVGPlugin)

const MAX_WIDTH = 1100
const SIDE_PADDING = 24
const availableWidth = () =>
  Math.min(MAX_WIDTH, window.innerWidth - SIDE_PADDING * 2)

// Label crossfade timing, as fractions of the morph, and how far labels drift.
const LABELS_OUT_BY = 0.55
const LABELS_IN_FROM = 0.45
const LABEL_DRIFT = 8
// A station fills in over the last 40% of the ride into it (and empties over
// the first 40% of the ride away).
const FILL_FROM = 0.6

/** 0 at `from`, 1 at `to`, eased in between. */
function smoothstep(from: number, to: number, t: number) {
  const x = Math.min(1, Math.max(0, (t - from) / (to - from)))
  return x * x * (3 - 2 * x)
}

// The line draws itself only on the first visit.
let introPlayed = false

type Ride = { from: string; to: string; progress: number }

type Props = {
  /** The stop the train is at. */
  trainAt: string
  /** True on a case study: the map is docked as a strip at the top. */
  docked: boolean
  onArrive: (stop: string) => void
}

export default function TransitMap({ trainAt, docked, onArrive }: Props) {
  const root = useRef<SVGSVGElement>(null)
  const reduceMotion = useReducedMotion()

  // 0 = full map, 1 = docked strip. Tweened by GSAP, rendered by React.
  const [morph, setMorph] = useState(docked ? 1 : 0)
  const morphState = useRef({ t: morph })
  // The ride in progress: where from, where to, and how far along (0 to 1).
  // Null when the train is waiting at a stop. Progress is kept as a fraction,
  // not a distance, so the train stays on the track while the line morphs
  // underneath it.
  const [ride, setRide] = useState<Ride | null>(null)

  // The strip's width in pixels, kept up to date as the window resizes.
  const [stripWidth, setStripWidth] = useState(availableWidth)
  useEffect(() => {
    const onResize = () => setStripWidth(availableWidth())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const points = pointsAt(morph, stripWidth)
  const view = viewAt(morph, stripWidth)
  // Sizes in map units (t = 0) and on-screen pixels in the strip (t = 1).
  const size = (onMap: number, onStrip: number) => lerp(onMap, onStrip, morph)
  // One stroke weight for the track and the station outlines.
  const lineWidth = size(5, 2)

  // Label crossfade: the map labels leave over the first half of the morph and
  // the strip labels arrive over the second, overlapping a little in the
  // middle. Neither travels through the line.
  const mapLabelOut = smoothstep(0, LABELS_OUT_BY, morph)
  const stripLabelIn = smoothstep(LABELS_IN_FROM, 1, morph)

  const { contextSafe } = useGSAP(
    () => {
      if (introPlayed || reduceMotion) return
      introPlayed = true
      gsap.from('.track', { drawSVG: 0, duration: 1.4, ease: 'power2.inOut', clearProps: 'all' })
      // Pops the group around each station's dots, never the dots themselves:
      // GSAP leaves its own transform origin on what it animates, which would
      // throw off the hover scale on the dots.
      gsap.from('.station-pop', {
        scale: 0,
        transformOrigin: '50% 50%',
        stagger: 0.2,
        delay: 0.8,
        ease: 'back.out(2.5)',
        clearProps: 'transform',
      })
      gsap.from('.station-label--map', {
        opacity: 0,
        stagger: 0.2,
        delay: 1,
        clearProps: 'opacity',
      })
    },
    { scope: root },
  )

  // Dock or undock whenever the page changes between map and case study.
  useGSAP(
    () => {
      gsap.to(morphState.current, {
        t: docked ? 1 : 0,
        duration: reduceMotion ? 0 : 1.3,
        ease: 'power2.inOut',
        overwrite: true,
        onUpdate: () => setMorph(morphState.current.t),
      })
    },
    { dependencies: [docked, reduceMotion] },
  )

  const startRide = contextSafe((stop: string) => {
    if (ride !== null || stop === trainAt) return
    const from = trainAt
    const fromD = stopDistance(points, from)
    const toD = stopDistance(points, stop)
    const total = stopDistance(points, stations[stations.length - 1].stop)

    // A ride that gets on or off at the map arrives 10% of the way: the page changes
    // then, so the map starts docking (or undocking) while the train is still
    // moving. Rides along the strip arrive when the train does.
    const changesDock = docked !== (stop !== HOME)
    const arriveAt = changesDock ? 0.1 : 1
    let arrived = false
    const arrive = () => {
      if (arrived) return
      arrived = true
      onArrive(stop)
    }

    const state = { progress: 0 }
    setRide({ from, to: stop, progress: 0 })
    gsap.to(state, {
      progress: 1,
      // Longer rides take longer, but never drag.
      duration: reduceMotion ? 0 : 0.5 + (Math.abs(toD - fromD) / total) * 1.2,
      ease: 'power2.inOut',
      onUpdate: () => {
        setRide({ from, to: stop, progress: state.progress })
        if (state.progress >= arriveAt) arrive()
      },
      onComplete: () => {
        arrive()
        setRide(null)
      },
    })
  })

  // How filled in each station's dot is, 0 to 1. The station the train is at
  // is filled in on the strip. It fills as the train pulls in and empties as
  // the train pulls away, rather than switching when the page changes.
  const occupancy = (stop: string) => {
    if (!ride) return stop === trainAt ? 1 : 0
    if (stop === ride.to) return smoothstep(FILL_FROM, 1, ride.progress)
    if (stop === ride.from) return 1 - smoothstep(0, 1 - FILL_FROM, ride.progress)
    return 0
  }

  const train = ride
    ? pointAtDistance(
        points,
        lerp(
          stopDistance(points, ride.from),
          stopDistance(points, ride.to),
          ride.progress,
        ),
      )
    : stopPoint(points, trainAt)

  return (
    <header
      className="map-frame"
      style={{
        height: `calc(${(1 - morph) * 100}vh + ${morph * STRIP_HEIGHT}px)`,
        borderBottomColor: `rgb(22 20 26 / ${morph * 0.12})`,
      }}
    >
      <svg
        ref={root}
        className="transit-map"
        viewBox={`0 0 ${view.width} ${view.height}`}
        style={{ aspectRatio: `${view.width} / ${view.height}` }}
        aria-label="Transit map"
      >
        <path
          className="track"
          d={pathFor(points)}
          style={{ strokeWidth: lineWidth }}
        />

        {stations.map((station) => {
          const p = stopPoint(points, station.stop)
          // The stop the train is at can't be ridden to: it gets no hover and
          // is marked disabled for screen readers.
          const here = station.stop === trainAt
          const current = docked && here
          const go = () => startRide(station.stop)
          return (
            <g
              key={station.stop}
              className="station"
              role="link"
              tabIndex={0}
              aria-label={station.label}
              aria-current={current ? 'page' : undefined}
              aria-disabled={here || undefined}
              onClick={go}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  go()
                }
              }}
            >
              <circle
                className="station-hit"
                cx={p.x}
                cy={p.y}
                r={size(36, 20)}
              />
              <g className="station-pop">
                <circle
                  className="station-dot"
                  cx={p.x}
                  cy={p.y}
                  r={size(16, 6)}
                  style={{ stroke: station.color, strokeWidth: lineWidth }}
                />
                <circle
                  className="station-dot station-dot-fill"
                  cx={p.x}
                  cy={p.y}
                  r={size(16, 6)}
                  style={{ fill: station.color }}
                  opacity={occupancy(station.stop) * morph}
                />
              </g>
              {/* Labels sit above the dots on the map and below them on the
                  strip. Rather than travel through the line, the map label
                  drifts up and fades out, then the strip label rises in. */}
              <text
                className="station-label station-label--map"
                aria-hidden
                x={p.x}
                y={p.y - size(34, 20) - LABEL_DRIFT * mapLabelOut}
                fontSize={size(22, 13)}
                opacity={1 - mapLabelOut}
              >
                {station.label}
              </text>
              <text
                className="station-label station-label--strip"
                aria-hidden
                x={p.x}
                y={p.y + size(34, 26) + LABEL_DRIFT * (1 - stripLabelIn)}
                fontSize={size(22, 13)}
                opacity={stripLabelIn}
              >
                {station.label}
              </text>
            </g>
          )
        })}

        <circle
          className="train"
          cx={train.x}
          cy={train.y}
          r={size(11, 6)}
          style={{ strokeWidth: size(3, 1.5) }}
        />
      </svg>
    </header>
  )
}
