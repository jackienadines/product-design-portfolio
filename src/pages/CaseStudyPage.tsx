import { useEffect, useRef } from 'react'
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
  type Variants,
} from 'motion/react'
import type { CaseStudy } from '../stations'

type Props = {
  study: CaseStudy
  /** 1 or -1 when arriving from another case study, 0 when coming from the map. */
  direction: number
}

const easeOut = [0.22, 1, 0.36, 1] as const
const easeIn = [0.55, 0, 1, 0.45] as const

// Riding between case studies, content slides past like scenery: further down
// the line it leaves to the left and the next arrives from the right.
// Getting off at the map, it rises and fades in instead.
const pageVariants = (reduceMotion: boolean): Variants => ({
  enter: (direction: number) =>
    direction && !reduceMotion
      ? { x: `${direction * 100}%`, opacity: 1, y: 0 }
      : { x: 0, opacity: 0, y: reduceMotion ? 0 : 24 },
  present: {
    x: 0,
    y: 0,
    opacity: 1,
    transition: { duration: 0.8, ease: easeOut },
  },
  exit: (direction: number) =>
    direction && !reduceMotion
      ? { x: `${direction * -100}%`, transition: { duration: 0.35, ease: easeIn } }
      : { opacity: 0, transition: { duration: 0.25 } },
})

export default function CaseStudyPage({ study, direction }: Props) {
  const reduceMotion = useReducedMotion() ?? false
  const hero = useRef<HTMLDivElement>(null)

  // Parallax: the hero image drifts slower than the page as you scroll past it.
  const { scrollYProgress } = useScroll({
    target: hero,
    offset: ['start start', 'end start'],
  })
  const imageY = useTransform(scrollYProgress, [0, 1], ['0%', reduceMotion ? '0%' : '35%'])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  return (
    <motion.main
      className="case-study"
      style={{ '--line-color': study.color } as React.CSSProperties}
      custom={direction}
      variants={pageVariants(reduceMotion)}
      initial="enter"
      animate="present"
      exit="exit"
    >
      <header className="case-study-header">
        <p className="arriving">Now arriving: {study.station}</p>
        <h1>{study.title}</h1>
        <p className="summary">{study.summary}</p>
      </header>

      <div ref={hero} className="hero">
        <motion.div className="hero-image" style={{ y: imageY }}>
          Hero image or video
        </motion.div>
      </div>

      {['The problem', 'The process', 'The outcome'].map((heading) => (
        <section key={heading} className="case-study-section">
          <h2>{heading}</h2>
          <p>
            Placeholder copy. Replace with your story, and drop in images, videos
            and GIFs as you go.
          </p>
          <div className="media-placeholder">Image</div>
        </section>
      ))}
    </motion.main>
  )
}
