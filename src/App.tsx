import { useState } from 'react'
import { AnimatePresence } from 'motion/react'
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router'
import SiteNav from './components/SiteNav'
import TransitMap from './components/TransitMap'
import CaseStudyPage from './pages/CaseStudyPage'
import HomePage from './pages/HomePage'
import { HOME, caseStudies, findCaseStudy } from './stations'

function stopFromPath(pathname: string) {
  const slug = pathname.match(/^\/stations\/([^/]+)/)?.[1]
  return findCaseStudy(slug)?.slug
}

function Station({ direction }: { direction: number }) {
  const study = findCaseStudy(useParams().slug)
  return study ? (
    <CaseStudyPage study={study} direction={direction} />
  ) : (
    <Navigate to="/" replace />
  )
}

const stationIndex = (stop: string) => caseStudies.findIndex((c) => c.slug === stop)

export default function App() {
  const location = useLocation()
  const navigate = useNavigate()
  const currentStop = stopFromPath(location.pathname)

  // Which way the rider just travelled between case studies: 1 = further down
  // the line, -1 = back up it, 0 = getting on or off at the map.
  const [previousStop, setPreviousStop] = useState(currentStop)
  const [direction, setDirection] = useState(0)
  if (currentStop !== previousStop) {
    setDirection(
      currentStop && previousStop
        ? Math.sign(stationIndex(currentStop) - stationIndex(previousStop))
        : 0,
    )
    setPreviousStop(currentStop)
  }

  return (
    <>
      <SiteNav />

      {/* The map stays on screen everywhere: full size on the homepage,
          docked as a strip at the top of every case study. */}
      <TransitMap
        trainAt={currentStop ?? HOME}
        docked={currentStop !== undefined}
        onArrive={(stop) => navigate(stop === HOME ? '/' : `/stations/${stop}`)}
      />

      {/* `custom` reaches the page that's leaving, so it knows which way to go. */}
      <AnimatePresence mode="wait" custom={direction}>
        <Routes location={location} key={location.pathname}>
          <Route path="/" element={<HomePage />} />
          <Route path="/stations/:slug" element={<Station direction={direction} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AnimatePresence>
    </>
  )
}
