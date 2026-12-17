import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useReducedMotion } from 'motion/react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { ScrollToPlugin } from 'gsap/ScrollToPlugin'
import {
  HOME,
  NAV_HEIGHT,
  SIDE_PADDING,
  STRIP_HEIGHT,
  caseStudies,
  clamp,
  distanceAtStop,
  lerp,
  mapLayout,
  pathFor,
  pointAtDistance,
  pointsAt,
  stations,
  stopAtDistance,
  stopNumber,
  stopPoint,
} from '../stations'
import { heroSize, homeScroll, useHeroSize, useViewport } from '../viewport'
import SplitFlap from './SplitFlap'

gsap.registerPlugin(useGSAP, ScrollToPlugin)

// Label crossfade timing, as fractions of the morph, and how far labels drift.
const LABELS_OUT_BY = 0.55
const LABELS_IN_FROM = 0.45
const LABEL_DRIFT = 8
// A station fills in over the last 40% of the ride into it (and empties over
// the first 40% of the ride away).
const FILL_FROM = 0.6
// Below this much room per stop, the strip labels only the stop you're at.
const STRIP_LABEL_ROOM = 120
const CARD_WIDTH = 360
// Kept outside the component so the board gets the same array every render.
const HOP_ON = ['Hop on ↓']

/** 0 at `from`, 1 at `to`, eased in between. */
function smoothstep(from: number, to: number, t: number) {
  const x = clamp((t - from) / (to - from), 0, 1)
  return x * x * (3 - 2 * x)
}

// The first visit opens on the hero alone. After a short pause the line
// slides up into place from the bottom of the screen, and "Hop on" turns over
// as it arrives. Later visits skip straight to the finished page.
let introPlayed = false
const INTRO_PAUSE = 0.4
const INTRO_SLIDE = 0.9
const HOP_ON_AT = INTRO_PAUSE + INTRO_SLIDE * 0.6

// Where a ride starts and ends, counted in stops (see stations.ts). `from` is
// the station it left, if it left from one: on the homepage the train can be
// anywhere along the line.
type Ride = { fromStop: number; toStop: number; from?: string; to: string; progress: number }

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
  const viewport = useViewport()
  // The map fills the screen below the nav.
  const mapHeight = viewport.height - NAV_HEIGHT
  const layout = mapLayout(viewport.width, useHeroSize())
  const scrollY = useSyncExternalStore(homeScroll.subscribe, homeScroll.get)

  // 0 = full map, 1 = docked strip. Tweened by GSAP, rendered by React.
  const [morph, setMorph] = useState(docked ? 1 : 0)
  const morphState = useRef({ t: morph })
  // The ride in progress, or null when the train isn't being ridden somewhere.
  const [ride, setRide] = useState<Ride | null>(null)

  // The hero's text sets how tall the hero is: measure it whenever it changes
  // size (a new width rewraps it), before it's painted.
  const heroContent = useRef<HTMLDivElement>(null)
  const heroShown = morph < 1
  useLayoutEffect(() => {
    const el = heroContent.current
    if (!el) return
    const measure = () => heroSize.set(el.offsetHeight)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [heroShown])

  const points = pointsAt(morph, layout)
  // Sizes on the map (t = 0) and on the strip (t = 1).
  const size = (onMap: number, onStrip: number) => lerp(onMap, onStrip, morph)
  // One stroke weight for the track and the station outlines.
  const lineWidth = size(5, 2)

  // Label crossfade: the map labels leave over the first half of the morph and
  // the strip labels arrive over the second, overlapping a little in the
  // middle. Neither travels through the line.
  const mapLabelOut = smoothstep(0, LABELS_OUT_BY, morph)
  const stripLabelIn = smoothstep(LABELS_IN_FROM, 1, morph)

  // ---------- Scrolling the homepage ----------
  // Scrolling rides the train along the line, a pixel of track per pixel of
  // scroll, and the map moves to keep the train where Home was on screen: it
  // scrolls up while the line drops, then sideways along the track.
  const ridden = clamp(scrollY, 0, layout.length)
  const scrolledStop = stopAtDistance(layout.points, ridden)
  const scrolledTrain = pointAtDistance(layout.points, ridden)
  const mapCamera = {
    x: clamp(scrolledTrain.x - layout.rider.x, 0, layout.maxCamera.x),
    y: clamp(scrolledTrain.y - layout.rider.y, 0, layout.maxCamera.y),
  }
  // Past the end of the line the page scrolls on, and the map goes up with it.
  const pastEnd = Math.max(0, scrollY - layout.length) * (1 - morph)
  // Docked, the camera rests at the top left: the strip is already laid out
  // in the content column.
  const camera = {
    x: lerp(mapCamera.x, 0, morph),
    y: lerp(mapCamera.y, 0, morph),
  }
  const frameHeight = lerp(mapHeight, STRIP_HEIGHT, morph)
  const stripLabelsFit =
    (layout.column.width - 120) / (stations.length - 1) >= STRIP_LABEL_ROOM
  const cardWidth = Math.min(CARD_WIDTH, viewport.width - SIDE_PADDING * 2)

  const [playIntro] = useState(() => !introPlayed)
  const { contextSafe } = useGSAP(
    () => {
      // Decided once, when the map first renders, so React running this
      // twice in development still plays it.
      if (!playIntro || reduceMotion) return
      introPlayed = true
      // Opening straight onto a case study, there's no hero to wait on.
      if (docked) return
      gsap.from('.map-intro', {
        y: mapHeight,
        duration: INTRO_SLIDE,
        delay: INTRO_PAUSE,
        ease: 'power3.out',
        clearProps: 'transform',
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

  // Where the train is, in stops: riding, waiting at a case study, or wherever
  // the homepage has been scrolled to.
  const trainStop = ride
    ? lerp(ride.fromStop, ride.toStop, ride.progress)
    : docked
      ? stopNumber(trainAt)
      : scrolledStop

  // On the homepage, clicking a station scrolls the train there; clicking
  // the one it's already at sends it on to the next. Getting off is the
  // card's job.
  const atStop = (n: number) => Math.abs(scrolledStop - n) < 0.02
  const scrollToStation = contextSafe((stop: string) => {
    const n = stopNumber(stop)
    const target = atStop(n) ? n + 1 : n
    if (target >= stations.length) return
    const y = distanceAtStop(layout.points, target)
    gsap.to(window, {
      scrollTo: y,
      // Longer trips take longer, but never drag.
      duration: reduceMotion ? 0 : 0.6 + Math.min(1.2, Math.abs(y - scrollY) / 1500),
      ease: 'power2.inOut',
      // Hand control back the moment the reader scrolls themselves.
      autoKill: true,
      overwrite: true,
    })
  })

  const startRide = contextSafe((stop: string) => {
    if (ride !== null || stop === trainAt) return
    const fromStop = trainStop
    const toStop = stopNumber(stop)
    const from = Number.isInteger(fromStop) ? stations[fromStop].stop : undefined
    const fromD = distanceAtStop(points, fromStop)
    const toD = distanceAtStop(points, toStop)
    const total = distanceAtStop(points, stations.length - 1)
    // Back at Home, the homepage opens at the top.
    if (stop === HOME) homeScroll.set(0)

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
    const update = () => setRide({ fromStop, toStop, from, to: stop, progress: state.progress })
    update()
    gsap.to(state, {
      progress: 1,
      // Longer rides take longer, but never drag.
      duration: reduceMotion ? 0 : 0.5 + (Math.abs(toD - fromD) / total) * 1.2,
      ease: 'power2.inOut',
      onUpdate: () => {
        update()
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

  const train = pointAtDistance(points, distanceAtStop(points, trainStop))

  return (
    <header
      className="map-frame"
      style={{
        height: frameHeight,
        transform: pastEnd ? `translateY(${-pastEnd}px)` : undefined,
        borderBottomColor: `rgb(22 20 26 / ${morph * 0.12})`,
      }}
    >
      <svg
        ref={root}
        className="transit-map"
        viewBox={`${camera.x} ${camera.y} ${viewport.width} ${frameHeight}`}
        aria-label="Transit map"
      >
        <g className="map-intro">
          <path
            className="track"
            d={pathFor(points)}
            style={{ strokeWidth: lineWidth }}
          />

          {stations.map((station) => {
            const p = stopPoint(points, station.stop)
            const here = station.stop === trainAt
            const current = docked && here
            // A station that would go nowhere gets no hover and is marked
            // disabled for screen readers: on the strip, the stop you're at; on
            // the map, the end of the line once the train is there.
            const last = stopNumber(station.stop) === stations.length - 1
            const disabled = docked ? here : last && atStop(stations.length - 1)
            const go = () =>
              docked ? startRide(station.stop) : scrollToStation(station.stop)
            return (
              <g
                key={station.stop}
                className="station"
                role={docked ? 'link' : 'button'}
                tabIndex={0}
                aria-label={station.label}
                aria-current={current ? 'page' : undefined}
                aria-disabled={disabled || undefined}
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
                {/* Labels sit above the dots on the map and below them on the
                    strip. Rather than travel through the line, the map label
                    drifts up and fades out, then the strip label rises in. */}
                <text
                  className="station-label station-label--map"
                  aria-hidden
                  x={p.x}
                  y={p.y - size(34, 20) - LABEL_DRIFT * mapLabelOut}
                  fontSize={size(22, 13)}
                  // Home needs no label on the map: the hero above it is Home.
                  opacity={station.stop === HOME ? 0 : 1 - mapLabelOut}
                >
                  {station.label}
                </text>
                <text
                  className="station-label station-label--strip"
                  aria-hidden
                  x={p.x}
                  y={p.y + size(34, 26) + LABEL_DRIFT * (1 - stripLabelIn)}
                  fontSize={size(22, 13)}
                  opacity={stripLabelsFit || here ? stripLabelIn : 0}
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
        </g>
      </svg>

      {/* The hero sits above the line and scrolls away as the train sets off.
          Gone entirely once docked, so its heading never competes with the
          case study's. */}
      {morph < 1 && (
        <div
          className="hero-intro"
          style={{
            left: layout.column.left,
            width: layout.column.width,
            height: layout.heroHeight,
            transform: `translateY(${-mapCamera.y}px)`,
            opacity: 1 - mapLabelOut,
          }}
        >
          <div ref={heroContent}>
            <h1 className="hero-greeting">
              I'm Jackie, a Berlin-based product designer.
            </h1>
            <p className="hero-tagline">
              I create tools that connect people
              <br />
              with information.
            </p>
            <p className="hero-hop">
              {/* On the first visit it waits for the line; afterwards it
                  turns over as soon as the hero appears. */}
              <SplitFlap
                lines={HOP_ON}
                label="Hop on"
                delay={introPlayed ? 0 : HOP_ON_AT}
              />
            </p>
          </div>
        </div>
      )}

      {/* Each stop's card shows under the track as the train comes in, and
          goes again as it pulls away. */}
      {morph < 1 &&
        caseStudies.map((study) => {
          const onMap = stopPoint(layout.points, study.slug)
          const near =
            1 -
            smoothstep(
              layout.gap * 0.2,
              layout.gap * 0.5,
              Math.abs(scrolledTrain.x - onMap.x),
            )
          const opacity = near * (1 - mapLabelOut)
          const p = stopPoint(points, study.slug)
          return (
            <article
              key={study.slug}
              className="stop-card"
              style={
                {
                  '--line-color': study.color,
                  // Starts under the dot, but stays on screen.
                  left: clamp(
                    p.x - camera.x - 16,
                    SIDE_PADDING,
                    viewport.width - cardWidth - SIDE_PADDING,
                  ),
                  width: cardWidth,
                  top: p.y - camera.y + 48,
                  opacity,
                  transform: `translateY(${(1 - near) * 12}px)`,
                  // Out of the way of clicks and the tab order while hidden.
                  visibility: opacity < 0.02 ? 'hidden' : undefined,
                } as React.CSSProperties
              }
            >
              <p className="stop-card-station">{study.station}</p>
              <h2>{study.title}</h2>
              <p className="stop-card-summary">{study.summary}</p>
              <button type="button" onClick={() => startRide(study.slug)}>
                Get off here →
              </button>
            </article>
          )
        })}
    </header>
  )
}
