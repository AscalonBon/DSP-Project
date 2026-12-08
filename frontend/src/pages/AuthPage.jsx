import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { PageHero } from '../components/SiteLayout.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { inputClass } from '../lib/format.js'

function AuthPage({ mode }) {
  const isRegistration = mode === 'register'
  const { user, login, register } = useAuth()
  const location = useLocation()
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Already logged in (or just logged in): go where the user was heading.
  if (user) {
    const destination = user.onboarded ? (location.state?.from ?? '/dashboard') : '/onboarding'
    return <Navigate to={destination} replace />
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget) // read before any await

    if (isRegistration && form.get('password') !== form.get('confirmPassword')) {
      setMessage('The passwords do not match. Please check and try again.')
      return
    }

    setSubmitting(true)
    setMessage('')
    try {
      if (isRegistration) {
        await register(form.get('name'), form.get('email'), form.get('password'))
      } else {
        await login(form.get('email'), form.get('password'))
      }
    } catch (error) {
      setMessage(error.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main>
      <PageHero
        eyebrow={isRegistration ? 'Create an account' : 'Welcome back'}
        title={isRegistration ? 'Join DermaCare.' : 'Log in to DermaCare.'}
        description={
          isRegistration
            ? 'Create an account to get started with AI-powered dermatology insights.'
            : 'Sign in to continue to your DermaCare account.'
        }
      />

      <section className="bg-[#edf3fb] px-6 py-16 md:px-12">
        <div className="mx-auto max-w-160">
          <form
            onSubmit={handleSubmit}
            className="grid gap-5 rounded-3xl bg-white p-7 shadow-[0_16px_45px_rgba(16,35,63,0.10)] sm:p-10"
          >
            {isRegistration && (
              <label className="grid gap-2 text-sm font-bold text-[#17223d]">
                Full name
                <input autoComplete="name" className={inputClass} name="name" required type="text" />
              </label>
            )}

            <label className="grid gap-2 text-sm font-bold text-[#17223d]">
              Email address
              <input autoComplete="email" className={inputClass} name="email" required type="email" />
            </label>

            <label className="grid gap-2 text-sm font-bold text-[#17223d]">
              Password
              <input
                autoComplete={isRegistration ? 'new-password' : 'current-password'}
                className={inputClass}
                minLength={8}
                name="password"
                required
                type="password"
              />
            </label>

            {isRegistration && (
              <label className="grid gap-2 text-sm font-bold text-[#17223d]">
                Confirm password
                <input
                  autoComplete="new-password"
                  className={inputClass}
                  minLength={8}
                  name="confirmPassword"
                  required
                  type="password"
                />
              </label>
            )}

            <button
              className="mt-2 rounded-full bg-[#2168d7] px-6 py-4 text-sm font-bold text-white transition hover:bg-[#1957bb] disabled:opacity-60"
              disabled={submitting}
              type="submit"
            >
              {submitting ? 'Please wait…' : isRegistration ? 'Create account' : 'Login'}
            </button>

            {message && (
              <p aria-live="polite" className="rounded-xl bg-[#edf3fb] p-4 text-sm leading-6 text-[#17223d]" role="status">
                {message}
              </p>
            )}

            <p className="text-center text-sm text-[#65718a]">
              {isRegistration ? 'Already have an account?' : 'New to DermaCare?'}{' '}
              <Link
                className="font-bold text-[#2168d7] hover:underline"
                to={isRegistration ? '/login' : '/register'}
              >
                {isRegistration ? 'Login' : 'Create an account'}
              </Link>
            </p>
          </form>
        </div>
      </section>
    </main>
  )
}

export function LoginPage() {
  return <AuthPage mode="login" />
}

export function RegisterPage() {
  return <AuthPage mode="register" />
}
