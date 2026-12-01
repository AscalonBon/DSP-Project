import { Link, useNavigate } from 'react-router-dom'
import dermacareLogo from '../assets/logo.png'
import '../index.css'
import { useAuth } from '../context/AuthContext.jsx'

const PUBLIC_LINKS = [
  ['/', 'Home'],
  ['/about', 'About'],
  ['/how', 'How It Works'],
  ['/safety', 'Safety'],
  ['/faq', 'FAQ'],
]

const APP_LINKS = [
  ['/dashboard', 'Dashboard'],
  ['/analyze', 'Analyze'],
  ['/analyses', 'History'],
  ['/profile', 'Profile'],
  ['/safety', 'Safety'],
]

function SiteLayout({ children }) {
  const { user, loading, logout } = useAuth()
  const navigate = useNavigate()
  const links = user ? APP_LINKS : PUBLIC_LINKS

  async function handleLogout() {
    await logout()
    navigate('/')
  }

  return (
    <div className="min-h-screen overflow-hidden bg-white text-[#17223d]">
      <header className="landing-nav fixed inset-x-0 top-0 z-50 border-b border-white/15 text-white">
        <div className="mx-auto flex min-h-20 max-w-360 flex-wrap items-center justify-between px-6 md:px-12">
          <Link to={user ? '/dashboard' : '/'} aria-label="Dermacare home" className="flex items-center gap-3">
            <img src={dermacareLogo} alt="" className="h-12 w-12 object-contain" />
            <span className="text-lg font-bold tracking-[0.08em]">DERMACARE</span>
          </Link>

          <nav className="order-3 flex w-full items-center gap-6 overflow-x-auto whitespace-nowrap pb-3 lg:order-0 lg:w-auto lg:gap-8 lg:pb-0">
            {links.map(([to, label]) => (
              <Link key={to} to={to} className="nav-link">
                {label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {loading ? null : user ? (
              <>
                <span className="hidden text-sm font-semibold text-[#dce6f4] sm:inline">
                  {user.name?.split(' ')[0]}
                  {user.role === 'admin' && (
                    <span className="ml-2 rounded-full bg-[#77a8ff] px-2 py-0.5 text-xs font-bold text-[#10233f]">
                      Admin
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-full border-2 px-5 py-2 text-sm font-bold text-white transition hover:text-[#77a8ff]"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="px-5 py-2 text-sm font-bold rounded-full border-2 text-white transition hover:text-[#77a8ff]">
                  Login
                </Link>
                <Link to="/register" className="rounded-full bg-[#77a8ff] px-5 py-3 text-sm font-bold text-[#10233f] transition hover:bg-white hover:text-[#77a8ff]">
                  Sign up
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {children}

      <footer id="contact" className="border-t border-[#d8e1ef] bg-white px-6 py-10 md:px-12">
        <div className="mx-auto flex max-w-360 flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <Link to="/" className="flex items-center gap-3 text-[#17223d]">
            <img src={dermacareLogo} alt="" className="h-10 w-10 object-contain" />
            <span className="font-bold tracking-[0.08em]">DERMACARE</span>
          </Link>
          <p className="max-w-180 text-sm leading-6 text-[#65718a]">
            DermaCare provides AI-generated initial insights about dermatological conditions. It is not a diagnosis or a substitute for professional medical advice.
          </p>
        </div>
      </footer>
    </div>
  )
}

export function PageHero({ eyebrow, title, description }) {
  return (
    <section className="bg-[#0a1f43] px-6 pb-16 pt-40 text-white md:px-12 md:pb-20">
      <div className="mx-auto max-w-360">
        <p className="mb-6 flex items-center gap-4 text-sm font-bold uppercase tracking-[0.18em] text-[#bcd4ff]">
          <span className="h-px w-12 bg-[#77a8ff]" />
          {eyebrow}
        </p>
        <h1 className="max-w-180 text-5xl leading-[1.02] font-bold text-white sm:text-6xl">
          {title}
        </h1>
        <p className="mt-6 max-w-140 text-lg leading-8 text-[#dce6f4]">
          {description}
        </p>
      </div>
    </section>
  )
}

export default SiteLayout
