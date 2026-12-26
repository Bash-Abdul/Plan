import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Mail } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ErrorNotice } from '../../app/feedback'
import { apiVoid } from '../../shared/api/client'
import { sessionKey } from '../../shared/api/query-client'
import type { Account } from './session'

export function ForgotPassword() {
  const request = useMutation({
    mutationFn: (email: string) =>
      apiVoid('/auth/request-password-reset', { method: 'POST', body: { email } }),
  })

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (request.isPending) return
    const form = new FormData(event.currentTarget)
    request.mutate(String(form.get('email') ?? '').trim())
  }

  return (
    <section className="card account-card stack">
      <h1>Reset your password</h1>
      {request.isSuccess ? (
        <p role="status">
          If there’s a Dayfold account for that address, check your inbox for a reset link.
        </p>
      ) : (
        <form className="form" onSubmit={submit}>
          <label>
            Email
            <input name="email" type="email" autoComplete="email" maxLength={254} required />
          </label>
          <button className="pill primary" disabled={request.isPending}>
            {request.isPending ? 'Sending…' : 'Send reset link'}
          </button>
          {request.error && <ErrorNotice error={request.error} />}
        </form>
      )}
      <Link to="/login">Back to sign in</Link>
    </section>
  )
}

export function ResetPassword() {
  const [params, setParams] = useSearchParams()
  const [token, setToken] = useState(() => params.get('token'))
  const client = useQueryClient()
  const reset = useMutation({
    mutationFn: (newPassword: string) =>
      apiVoid('/auth/reset-password', { method: 'POST', body: { token, newPassword } }),
    onSuccess: async () => {
      setToken(null)
      await client.resetQueries({ queryKey: sessionKey, exact: true })
    },
  })

  useEffect(() => {
    if (params.has('token')) setParams({}, { replace: true })
  }, [params, setParams])

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (reset.isPending || !token) return
    reset.mutate(String(new FormData(event.currentTarget).get('newPassword') ?? ''))
  }

  return (
    <section className="card account-card stack">
      <h1>Choose a new password</h1>
      {reset.isSuccess ? (
        <p role="status">Your password has changed. Sign in with your new password.</p>
      ) : !token ? (
        <p>
          This reset link is missing or has expired.{' '}
          <Link to="/forgot-password">Request a new link</Link>.
        </p>
      ) : (
        <form className="form" onSubmit={submit}>
          <label>
            New password
            <input
              name="newPassword"
              type="password"
              autoComplete="new-password"
              required
              minLength={12}
              maxLength={128}
            />
          </label>
          <small>Use at least 12 characters.</small>
          <button className="pill primary" disabled={reset.isPending}>
            {reset.isPending ? 'Saving…' : 'Save new password'}
          </button>
          {reset.error && (
            <>
              <ErrorNotice error={reset.error} />
              <Link to="/forgot-password">Request a new link</Link>
            </>
          )}
        </form>
      )}
      <Link to="/login">Back to sign in</Link>
    </section>
  )
}

export function VerifyEmail() {
  const [params] = useSearchParams()
  const client = useQueryClient()
  const verified = params.get('verified') === '1' && !params.has('error')
  useEffect(() => {
    if (verified) void client.invalidateQueries({ queryKey: sessionKey, exact: true })
  }, [client, verified])
  return (
    <section className="card account-card stack">
      <h1>{verified ? 'Email confirmed' : 'Check your verification link'}</h1>
      <p>
        {verified
          ? 'You can return to your planner.'
          : 'The link may have expired. Open your profile to request a new one.'}
      </p>
      <Link className="pill primary" to={verified ? '/today' : '/settings/profile'}>
        {verified ? 'Open Dayfold' : 'Open profile'}
      </Link>
    </section>
  )
}

export function VerificationStatus({
  account,
  children,
}: {
  account: Account
  children: ReactNode
}) {
  const [showToast, setShowToast] = useState(false)
  const resend = useMutation({
    mutationKey: ['account', account.id, 'resend-verification'],
    mutationFn: () =>
      apiVoid('/auth/send-verification-email', {
        method: 'POST',
        accountId: account.id,
        body: { email: account.email },
      }),
    onMutate: () => setShowToast(false),
    onSuccess: () => setShowToast(true),
  })

  useEffect(() => {
    if (!showToast) return
    const timeout = window.setTimeout(() => setShowToast(false), 6000)
    return () => window.clearTimeout(timeout)
  }, [showToast])

  return (
    <div className="profile-account-controls">
      <p className="profile-caption">
        {account.emailVerified
          ? 'Email verified.'
          : 'Verify your email to receive reminders by email.'}
      </p>
      <div className="profile-action-tiles">
        {!account.emailVerified && (
          <button
            className="pill"
            type="button"
            onClick={() => resend.mutate()}
            disabled={resend.isPending}
          >
            <Mail size={17} aria-hidden="true" />
            {resend.isPending ? 'Sending…' : 'Resend verification email'}
          </button>
        )}
        {children}
      </div>
      {resend.isSuccess && (
        <p className="muted">Check your inbox and spam folder for the verification link.</p>
      )}
      {resend.error && <ErrorNotice error={resend.error} />}
      <div className="verification-status" role="status" aria-atomic="true">
        {showToast && (
          <div className="verification-toast">
            <Mail size={18} aria-hidden="true" />
            <span>Verification email requested</span>
          </div>
        )}
      </div>
    </div>
  )
}
