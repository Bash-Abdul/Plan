import { useRef } from 'react'
import type { FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { ErrorNotice } from '../../app/feedback'
import { ApiError } from '../../shared/api/client'
import { useAuthAction } from './session'

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const register = mode === 'register'
  const { state } = useLocation()
  const action = useAuthAction(mode)
  const submitting = useRef(false)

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
    <section className="card account-card">
      <h1>{register ? 'Create your account' : 'Sign in to Dayfold'}</h1>
      <form className="form" onSubmit={(event) => void submit(event)}>
        <fieldset className="form" disabled={action.isPending}>
          {register && (
            <label>
              Name
              <input name="name" autoComplete="name" required maxLength={100} />
            </label>
          )}
          <label>
            Email
            <input name="email" type="email" autoComplete="email" required maxLength={254} />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete={register ? 'new-password' : 'current-password'}
              required
              minLength={register ? 12 : undefined}
              maxLength={128}
            />
          </label>
          {register && <small>Use at least 12 characters.</small>}
          <button className="pill primary">
            {action.isPending ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
          </button>
        </fieldset>
        {action.error && (
          <ErrorNotice
            error={action.error}
            message={credentialsError ? 'Check your email and password and try again.' : undefined}
          />
        )}
      </form>
      {!register && (
        <Link className="account-link" to="/forgot-password">
          Forgot your password?
        </Link>
      )}
      <p className="account-link">
        {register ? 'Already have an account? ' : 'New to Dayfold? '}
        <Link to={register ? '/login' : '/register'} state={state}>
          {register ? 'Sign in' : 'Create an account'}
        </Link>
      </p>
    </section>
  )
}

export function LoginPage() {
  return <AuthPage mode="login" />
}
export function RegisterPage() {
  return <AuthPage mode="register" />
}
