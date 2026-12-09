const apiOrigin =
  import.meta.env.VITE_API_ORIGIN ||
  (import.meta.env.DEV ? 'http://localhost:3000' : window.location.origin)

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly requestId: string | null = null,
    readonly retryAfter: string | null = null,
  ) {
    super(`API request failed (${status})`)
  }
}

type ApiOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT'
  body?: unknown
  accountId?: string
  signal?: AbortSignal
}

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' })
  if (options.body !== undefined) headers.set('Content-Type', 'application/json')
  if (options.accountId) headers.set('X-Dayfold-Account', options.accountId)
  let response: Response
  try {
    response = await fetch(new URL('/api/v1' + path, apiOrigin), {
      method: options.method,
      headers,
      signal: options.signal,
      credentials: 'include',
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    })
  } catch (error) {
    if (options.signal?.aborted) throw error
    throw new ApiError(0)
  }

  const requestId = response.headers.get('X-Request-Id')
  if (!response.ok)
    throw new ApiError(response.status, requestId, response.headers.get('Retry-After'))
  try {
    return await response.json()
  } catch (error) {
    if (options.signal?.aborted) throw error
    throw new ApiError(502, requestId)
  }
}

export function errorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Something went wrong. Please try again.'
  switch (error.status) {
    case 0:
      return 'Dayfold could not reach the server. Check your connection and try again.'
    case 400:
      return 'Some details are invalid. Check your entries and try again.'
    case 401:
      return 'Your session has ended. Please sign in again.'
    case 403:
      return 'You do not have access to this action.'
    case 404:
      return 'This information could not be found.'
    case 409:
      return 'This information has changed. Refresh and review your changes.'
    case 412:
      return 'The signed-in account changed. Dayfold is refreshing your workspace.'
    case 429: {
      const seconds = Number(error.retryAfter)
      return error.retryAfter && Number.isFinite(seconds) && seconds > 0
        ? `Too many requests. Try again in ${Math.ceil(seconds)} seconds.`
        : 'Too many requests. Wait a moment and try again.'
    }
    default:
      return 'Dayfold could not complete the request. Please try again.'
  }
}
