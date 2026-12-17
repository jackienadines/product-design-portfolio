// Dev-only: one clock for every animation on the page, so it can be paused,
// slowed down or stepped a frame at a time.
//
//  - GSAP (map, train, track morph) is driven through gsap.updateRoot.
//  - Motion (page transitions) is driven through its manual timing mode, which
//    also keeps it off the browser's own animation engine so nothing escapes.
//  - CSS transitions (hover states) are paused and stepped through the Web
//    Animations API whenever the clock isn't running at normal speed.
//
// Scroll-linked effects (parallax) follow scroll position, not time, so they
// aren't affected: scroll to inspect them.

import gsap from 'gsap'
import { MotionGlobalConfig, processFrame } from 'motion/react'

export const FRAME_MS = 1000 / 60

export type TimeState = {
  playing: boolean
  speed: number
  /** Frames stepped since the clock was last paused. */
  framesSincePause: number
}

let state: TimeState = { playing: true, speed: 1, framesSincePause: 0 }
let clock = 0 // ms
const listeners = new Set<() => void>()
const heldCssAnimations = new Set<Animation>()

const setState = (next: Partial<TimeState>) => {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}

export const getTimeState = () => state
export const subscribeTime = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const normalSpeed = () => state.playing && state.speed === 1

// CSS animations run on the browser's clock. Hold them whenever ours isn't
// running at normal speed, and let them go again when it is.
function syncCssAnimations(advanceMs: number) {
  if (normalSpeed()) {
    heldCssAnimations.forEach((a) => a.playState === 'paused' && a.play())
    heldCssAnimations.clear()
    return
  }
  for (const a of document.getAnimations()) {
    if (a.playState === 'running') a.pause()
    if (a.playState !== 'paused') continue
    heldCssAnimations.add(a)
    if (advanceMs) a.currentTime = Number(a.currentTime ?? 0) + advanceMs
  }
}

function advance(ms: number) {
  clock += ms
  gsap.updateRoot(clock / 1000)
  processFrame(clock)
  syncCssAnimations(ms)
}

export function installTimeControl() {
  const w = window as unknown as { __timeControl?: boolean }
  if (w.__timeControl) return
  w.__timeControl = true

  MotionGlobalConfig.useManualTiming = true
  gsap.ticker.remove(gsap.updateRoot)
  clock = gsap.ticker.time * 1000

  let last = performance.now()
  const loop = (now: number) => {
    // Cap the gap so returning to a background tab doesn't jump ahead.
    const delta = Math.min(now - last, 100)
    last = now
    if (state.playing) advance(delta * state.speed)
    else syncCssAnimations(0)
    requestAnimationFrame(loop)
  }
  requestAnimationFrame(loop)
}

export const timeControls = {
  togglePlay: () =>
    setState({ playing: !state.playing, framesSincePause: 0 }),
  step: (frames = 1) => {
    if (state.playing) setState({ playing: false, framesSincePause: 0 })
    advance(frames * FRAME_MS)
    setState({ framesSincePause: state.framesSincePause + frames })
  },
  setSpeed: (speed: number) => setState({ speed }),
}
