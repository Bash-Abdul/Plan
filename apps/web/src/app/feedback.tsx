import { isRouteErrorResponse, Link, useRouteError } from 'react-router'
import { ApiError, errorMessage } from '../shared/api/client'

export function Loading({ label = 'Loading Dayfold…' }: { label?: string }) {
  return (
    <div className="card loading-card" role="status">
      <p>{label}</p>
      <div className="skeleton" aria-hidden="true" />
      <div className="skeleton" aria-hidden="true" />
    </div>
  )
}

export function ErrorNotice({ error, message }: { error: unknown; message?: string }) {
  return (
    <div role="alert" className="feedback">
      <p>{message ?? errorMessage(error)}</p>
      {error instanceof ApiError && error.requestId && <small>Request ID {error.requestId}</small>}
    </div>
  )
}

export function RequestFailure({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <section className="card stack">
      <ErrorNotice error={error} />
      <button className="pill" onClick={retry}>
        Try again
      </button>
    </section>
  )
}

export function NotFound() {
  return (
    <section className="card stack">
      <h1>Page not found</h1>
      <p>This page may have moved. You can return to your Dayfold workspace.</p>
      <Link to="/" className="pill primary">
        Back to Dayfold
      </Link>
    </section>
  )
}

export function RouteFailure() {
  const error = useRouteError()
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFound />
  return (
    <section className="card stack">
      <h1>This page could not open</h1>
      <p>Try reloading the page, or return to Dayfold.</p>
      <div className="form-actions">
        <Link to="/" className="pill">
          Back to Dayfold
        </Link>
        <button className="pill primary" onClick={() => window.location.reload()}>
          Reload page
        </button>
      </div>
    </section>
  )
}
