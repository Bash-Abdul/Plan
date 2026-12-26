import { useRef, useState } from 'react'
import type { FormEvent, ReactElement } from 'react'
import { Eye, EyeOff, LockKeyhole, Mail, UserRound } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { ErrorNotice } from '../../app/feedback'
import { Brand } from '../../app/layouts'
import leaves from '../../assets/auth-leaves.webp'
import stones from '../../assets/auth-stones.webp'
import { ApiError } from '../../shared/api/client'
import { useAuthAction } from './session'
import './auth-page.css'

function AuthPage({ mode }: { mode: 'login' | 'register' }): ReactElement {
  const register = mode === 'register'
  const { state } = useLocation()
  const action = useAuthAction(mode)
  const submitting = useRef(false)
  const [showPassword, setShowPassword] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (submitting.current) return
    submitting.current = true
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') ?? '').trim()
    const password = String(form.get('password') ?? '')
    const name = register ? String(form.get('name') ?? '').trim() : undefined
    try {
      await action.mutateAsync({ email, password, name })
    } catch {
      // The mutation exposes a normalised error below the form.
    } finally {
      submitting.current = false
    }
  }

  const credentialsError = action.error instanceof ApiError && action.error.status === 401
  return (
    <section className={`auth-entry auth-entry--${mode}`} aria-labelledby="auth-title">
      {!register && <img className="auth-entry-leaves" src={leaves} alt="" />}
      <div className="auth-entry-grid">
        <div className="auth-entry-copy">
          <Brand />
          <h1 id="auth-title">{register ? 'Create your account' : 'Sign in'}</h1>
          {register && <p>Plan, organise and stay on top of everyday life.</p>}
        </div>
        <img className="auth-entry-art" src={stones} alt="" />
        <div className="auth-entry-fields">
          <form className="auth-entry-form" onSubmit={(event) => void submit(event)}>
            <fieldset disabled={action.isPending}>
              {register && (
                <div className="auth-entry-field">
                  <label htmlFor="auth-name">Name</label>
                  <div className="auth-entry-input">
                    <UserRound aria-hidden="true" />
                    <input
                      id="auth-name"
                      name="name"
                      autoComplete="name"
                      placeholder="Your name"
                      required
                      maxLength={100}
                    />
                  </div>
                </div>
              )}
              <div className="auth-entry-field">
                <label htmlFor="auth-email">Email</label>
                <div className="auth-entry-input">
                  <Mail aria-hidden="true" />
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    required
                    maxLength={254}
                  />
                </div>
              </div>
              <div className="auth-entry-field">
                <label htmlFor="auth-password">Password</label>
                <div className="auth-entry-input">
                  <LockKeyhole aria-hidden="true" />
                  <input
                    id="auth-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={register ? 'new-password' : 'current-password'}
                    placeholder={register ? 'Create a password' : 'Enter your password'}
                    aria-describedby={register ? 'auth-password-hint' : undefined}
                    required
                    minLength={register ? 12 : undefined}
                    maxLength={128}
                  />
                  <button
                    className="auth-entry-reveal"
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                  </button>
                </div>
                {register && <small id="auth-password-hint">Use at least 12 characters.</small>}
                {!register && <Link to="/forgot-password">Forgot password?</Link>}
              </div>
              <button className="auth-entry-submit" type="submit">
                {action.isPending ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
              </button>
            </fieldset>
            {action.error && (
              <ErrorNotice
                error={action.error}
                message={
                  credentialsError ? 'Check your email and password and try again.' : undefined
                }
              />
            )}
          </form>
          <p className="auth-entry-switch">
            {register ? 'Already have an account? ' : 'Don’t have an account? '}
            <Link to={register ? '/login' : '/register'} state={state}>
              {register ? 'Sign in' : 'Sign up'}
            </Link>
          </p>
        </div>
      </div>
    </section>
  )
}

export function LoginPage(): ReactElement {
  return <AuthPage key="login" mode="login" />
}

export function RegisterPage(): ReactElement {
  return <AuthPage key="register" mode="register" />
}
