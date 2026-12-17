import { ApiError, NetworkError } from '@/api/httpClient'

export const loginMessages = {
  title: 'Sign in',
  email: 'Email',
  password: 'Password',
  pending: 'Signing in…',
  loading: 'Loading…',
  incorrect: 'Email or password is incorrect.',
  tooMany: 'Too many attempts. Please try again later.',
  server: 'Server problem. Please try again later.',
  network: "Can't reach the server. Check your connection and try again.",
  generic: 'Something went wrong. Please try again.',
}

type LoginErrors = { form?: string; fields: { email?: string; password?: string } }

export function getLoginErrors(error: unknown): LoginErrors {
  const fields: LoginErrors['fields'] = {}
  if (error instanceof NetworkError) return { form: loginMessages.network, fields }
  if (error instanceof ApiError) {
    if (error.status === 401) return { form: loginMessages.incorrect, fields }
    if (error.status === 429) return { form: loginMessages.tooMany, fields }
    if (error.status >= 500) return { form: loginMessages.server, fields }
    if (error.status === 400) {
      const other: string[] = []
      for (const [key, messages] of Object.entries(error.fieldErrors ?? {})) {
        const first = messages[0]
        if (!first) continue
        if (key === 'email' || key === 'password') fields[key] = first
        else other.push(first)
      }
      if (other.length) return { form: other.join(' '), fields }
      if (fields.email || fields.password) return { fields }
      return { form: error.message, fields }
    }
  }
  return { form: loginMessages.generic, fields }
}

export function getRedirectTarget(state: unknown): string {
  if (!state || typeof state !== 'object' || !('from' in state)) return '/'
  const { from } = state
  if (!from || typeof from !== 'object' || !('pathname' in from)) return '/'
  const { pathname } = from
  if (typeof pathname !== 'string' || !pathname.startsWith('/') ||
      pathname.startsWith('//') || pathname.includes('\\') ||
      pathname === '/login' || pathname.startsWith('/login/')) return '/'

  const search = 'search' in from && typeof from.search === 'string' ? from.search : ''
  const hash = 'hash' in from && typeof from.hash === 'string' ? from.hash : ''
  return pathname + (search.startsWith('?') ? search : '') + (hash.startsWith('#') ? hash : '')
}
