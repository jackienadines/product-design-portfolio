import type { MouseEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { type HomeTarget, requestHomeScroll, scrollHome } from '../homeNav'
import signature from '../assets/signature.png'

const links: { label: string; target: HomeTarget }[] = [
  { label: 'Case Studies', target: 'case-studies' },
  { label: 'Writing', target: 'writing' },
  { label: 'About', target: 'about' },
]

// The site's nav, as on jackiestrawbridge.com: the signature on the left, the
// sections on the right. Everything it links to is on the homepage, so on the
// homepage it scrolls there, and from a case study it goes home first.
export default function SiteNav() {
  const { pathname } = useLocation()
  const navigate = useNavigate()

  const go = (target: HomeTarget) => (e: MouseEvent) => {
    // Let modified clicks open a new tab as usual.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    if (pathname === '/') {
      scrollHome(target)
    } else {
      requestHomeScroll(target)
      navigate('/')
    }
  }

  return (
    <nav className="site-nav" aria-label="Site">
      <div className="site-nav-inner">
        <a href="/" className="site-nav-home" onClick={go('top')}>
          <img src={signature} alt="Home" width={60} height={32} />
        </a>
        <ul>
          {links.map(({ label, target }) => (
            <li key={target}>
              <a href={`/#${target}`} onClick={go(target)}>
                {label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  )
}
