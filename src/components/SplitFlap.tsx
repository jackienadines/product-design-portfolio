import { memo, useRef } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { useReducedMotion } from 'motion/react'

// Text shown as a split-flap departures board. When it appears, every tile
// starts blank and flips forward through its drum until it reaches its letter,
// the way a board turns over to show a new train.

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

// The characters on each tile's drum, in the order they come round. A tile only
// turns forward, so it reaches a letter by passing every one before it: later
// letters take longer to settle.
const DRUM = " ABCDEFGHIJKLMNOPQRSTUVWXYZ.,'-&0123456789↓"
const FLIP = 0.06 // seconds per flap
const FADE_IN = 0.3 // the blank tiles appearing
const START = 0.2 // after the tiles appear, before they start to turn
const JITTER = 0.15 // tiles don't all start in the same instant
// Shading, as brightness: a flap darkens as it tips away from the light, and
// its back, which comes round as it lands, starts out darker than its front.
const TIPPED = 0.82 // the front, edge-on at the middle
const BACK = 0.72 // the back, edge-on at the middle
const UNDER = 0.9 // the half below, in the falling flap's shadow

type Props = {
  /** One string per row of the board. Rows wrap between words if they must. */
  lines: string[]
  /** What screen readers hear, if not the lines themselves. */
  label?: string
  /** Seconds before the board appears, after it mounts. */
  delay?: number
}

function SplitFlap({ lines, label, delay = 0 }: Props) {
  const root = useRef<HTMLSpanElement>(null)
  const reduceMotion = useReducedMotion()

  useGSAP(
    () => {
      // Without motion the tiles simply show their letters, as rendered.
      if (reduceMotion) return
      // The blank board fades in, then starts to turn.
      gsap.from('.flap-board', { opacity: 0, duration: FADE_IN, delay, clearProps: 'opacity' })
      root.current!.querySelectorAll<HTMLElement>('.flap').forEach((tile) => {
        const target = tile.dataset.char!
        const steps = Math.max(0, DRUM.indexOf(target))
        const sequence = DRUM.slice(0, steps + 1)
        const [top, bottom, leafTop, leafBottom] = Array.from(
          tile.children,
        ) as HTMLElement[]
        const show = (half: HTMLElement, char: string) => {
          const text = half.firstElementChild!
          if (text.textContent !== char) text.textContent = char
        }

        // `p` counts flaps turned. Each one is two moves: the top half of the
        // old letter falls forward to the middle, then the bottom half of the
        // new one carries on down into place.
        const render = (p: number) => {
          if (p >= steps) {
            show(top, target)
            show(bottom, target)
            leafTop.style.visibility = 'hidden'
            leafBottom.style.visibility = 'hidden'
            bottom.style.filter = ''
            return
          }
          const k = Math.floor(p)
          const phase = p - k
          const current = sequence[k]
          const next = sequence[k + 1]
          show(top, next)
          show(bottom, current)
          show(leafTop, current)
          show(leafBottom, next)
          if (phase < 0.5) {
            const fall = (phase / 0.5) ** 2 // speeds up as it drops
            leafTop.style.visibility = 'visible'
            leafTop.style.transform = `rotateX(${-90 * fall}deg)`
            leafTop.style.filter = `brightness(${lerp(1, TIPPED, fall)})`
            bottom.style.filter = `brightness(${lerp(1, UNDER, fall)})`
            leafBottom.style.visibility = 'hidden'
          } else {
            const land = 1 - (1 - (phase - 0.5) / 0.5) ** 2 // slows as it lands
            leafTop.style.visibility = 'hidden'
            leafBottom.style.visibility = 'visible'
            leafBottom.style.transform = `rotateX(${90 - 90 * land}deg)`
            leafBottom.style.filter = `brightness(${lerp(BACK, 1, land)})`
          }
        }

        const state = { p: 0 }
        render(0)
        gsap.to(state, {
          p: steps,
          duration: steps * FLIP,
          ease: 'none',
          delay: delay + FADE_IN + START + Math.random() * JITTER,
          onUpdate: () => render(state.p),
        })
      })
    },
    { scope: root, dependencies: [reduceMotion] },
  )

  return (
    <span ref={root}>
      <span className="visually-hidden">{label ?? lines.join(' ')}</span>
      <span className="flap-board" aria-hidden>
        {lines.map((line, row) => (
          <span key={row} className="flap-row">
            {line.split(' ').map((word, w) => (
              <span key={w} className="flap-word">
                {[...word.toUpperCase()].map((char, c) => (
                  // The static halves show the letters under the flap; the two
                  // leaves are the halves that flip.
                  <span key={c} className="flap" data-char={char}>
                    <span className="flap-half flap-top"><span>{char}</span></span>
                    <span className="flap-half flap-bottom"><span>{char}</span></span>
                    <span className="flap-half flap-top flap-leaf"><span>{char}</span></span>
                    <span className="flap-half flap-bottom flap-leaf"><span>{char}</span></span>
                  </span>
                ))}
              </span>
            ))}
          </span>
        ))}
      </span>
    </span>
  )
}

// The map re-renders on every scroll frame; the board must not, or React would
// fight the flips over the tiles' letters.
export default memo(SplitFlap)
