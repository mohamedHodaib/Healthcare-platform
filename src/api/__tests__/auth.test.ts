import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { AuthResult } from '../types'

const values = new Map<string, string>()
const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>()
const effects: Array<() => void | (() => void)> = []
const cleanups: Array<() => void> = []
const stateUpdates = vi.fn()

// Exercise the provider's real callbacks and effect without a DOM renderer.
vi.mock('react', async importOriginal => ({
  ...await importOriginal<typeof import('react')>(),
  useState: (initial: unknown) => [initial, (value: boolean) => stateUpdates(initial, value)],
  useRef: (current: unknown) => ({ current }),
  useCallback: (fn: unknown) => fn,
  useSyncExternalStore: (_: unknown, read: () => unknown) => read(),
  useEffect: (effect: () => void) => effects.push(effect),
}))

beforeEach(() => {
  vi.stubEnv('VITE_API_BASE_URL', 'https://example.invalid')
  values.clear()
  stateUpdates.mockClear()
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  vi.stubGlobal('window', new EventTarget())
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  })
  let tail = Promise.resolve()
  vi.stubGlobal('navigator', { locks: {
    request: (name: string, work: () => Promise<void>) => {
      expect(name).toBe('auth-refresh')
      const result = tail.then(work)
      tail = result.catch(() => {})
      return result
    },
  } })
})

afterEach(() => {
  vi.useRealTimers()
  cleanups.splice(0).forEach(stop => stop())
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

async function tab() {
  vi.resetModules()
  const store = await import('@/features/auth/tokenStorage')
  const http = await import('../httpClient')
  const api = await import('../authApi')
  const { AuthProvider } = await import('@/features/auth/AuthContext')
  const auth = AuthProvider({ children: null }).props.value
  const pending = effects.splice(0)
  const mount = () => {
    for (const effect of pending) {
      const stop = effect()
      if (stop) cleanups.push(stop)
    }
  }
  return { store, http, api, auth, mount }
}

function pair(id = 'A', version = 1, payload: object = { sub: id, role: 'Patient', version }): AuthResult {
  const encode = (data: object) => btoa(JSON.stringify(data))
    .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
  return {
    accessToken: [encode({ alg: 'HS256' }), encode(payload), encode({ version })].join('.'),
    refreshToken: id + version,
    expiresAtUtc: '2030-01-01T00:00:00Z',
  }
}

const response = (status: number) => new Response(null, { status })
const bodyOf = (init: RequestInit) => JSON.parse(String(init.body ?? '{}'))
const notify = (key: string) => window.dispatchEvent(Object.assign(new Event('storage'), {
  key, newValue: localStorage.getItem(key), storageArea: localStorage,
}))

test('D1 expired logout revokes rotated token and resolves', async () => {
  const { store, auth } = await tab()
  store.setTokens(pair())
  const rotated = pair('A', 2)
  let revoked = false
  fetchMock.mockImplementation(async (url, init) => {
    if (url.endsWith('/refresh')) return Response.json(rotated)
    const bearer = new Headers(init.headers).get('Authorization')
    if (bearer !== 'Bearer ' + rotated.accessToken) return response(401)
    revoked = url.endsWith('/api/auth/logout') && init.method === 'POST' &&
      bodyOf(init).refreshToken === rotated.refreshToken
    return response(revoked ? 204 : 400)
  })
  const resolved = await auth.logout().then(() => true, () => false)
  expect({ resolved, revoked }).toEqual({ resolved: true, revoked: true })
  expect(store.getUser()).toBeNull()
  expect(values.size).toBe(0)
})

test('D2 transient failures preserve session and 401 clears it', async () => {
  const { store, http } = await tab()
  const results: boolean[] = []
  for (const status of [0, 500, 401]) {
    store.setTokens(pair())
    fetchMock.mockImplementationOnce(async () => {
      if (!status) throw new TypeError('offline')
      return response(status)
    })
    const failure = await http.refresh().then(() => null, error => error)
    const surfaced = status ? failure?.status === status : failure?.constructor.name === 'NetworkError'
    const kept = store.getUser()?.id === 'A' && store.getRefreshToken() === pair().refreshToken
    results.push(surfaced && (status === 401 ? !store.getUser() && !store.getRefreshToken() : kept))
  }
  expect(results).toEqual([true, true, true])
})

test('D3 concurrent tabs restore through serialized rotation', async () => {
  const a = await tab()
  const b = await tab()
  let version = 1
  values.set('refreshToken', pair().refreshToken)
  fetchMock.mockImplementation(async (_, init) => {
    if (bodyOf(init).refreshToken !== pair('A', version).refreshToken) return response(401)
    return Response.json(pair('A', ++version))
  })
  await Promise.all([a.http.refresh(), b.http.refresh()])
  expect([a, b].map(t => t.store.getUser()?.id)).toEqual(['A', 'A'])
  expect(version).toBe(3)
})

test('D4 account switch blocks replay and logout propagates', async () => {
  const a = await tab()
  const b = await tab()
  a.mount()
  await Promise.resolve()
  a.store.setTokens(pair())
  let release!: (response: Response) => void
  const pending = new Promise<Response>(resolve => { release = resolve })
  let attempts = 0
  fetchMock.mockImplementation(async url => {
    if (url.endsWith('/login')) return Response.json(pair('B'))
    if (url.endsWith('/refresh')) return Response.json(pair('B', 2))
    if (url.endsWith('/logout')) return response(204)
    attempts++
    return pending
  })
  const result = a.http.request('/private').catch(error => error)
  await b.auth.login({ email: 'b@example.invalid', password: '' })
  notify('sessionUserId')
  await vi.waitFor(() => expect(a.store.getUser()?.id).toBe('B'), { timeout: 500 })
  release(response(401))
  expect(await result).toBeInstanceOf(a.http.SessionChanged)
  expect(attempts).toBe(1)
  notify('refreshToken')
  notify('sessionUserId')
  await Promise.resolve()
  expect(fetchMock).toHaveBeenCalledTimes(3)
  await b.auth.logout()
  notify('refreshToken')
  expect(a.store.getUser()).toBeNull()
  expect(a.store.getAccessToken()).toBeNull()
})

test.each(['login', 'register', 'refresh'])('D5 no retry for %s', async action => {
  const { store, http } = await tab()
  store.setTokens(pair())
  fetchMock.mockImplementation(async () => response(401))
  await expect(http.request('/api/auth/' + action, { method: 'POST' })).rejects.toMatchObject({ status: 401 })
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

test.each([
  [400, { error: 'Rejected' }, 'Rejected', undefined],
  [400, { Status: 400, Title: 'Invalid', Errors: { FirstName: ['Required'] } }, 'Invalid', { firstName: ['Required'] }],
  [409, { Status: 409, Title: 'Conflict', Detail: 'Duplicate' }, 'Duplicate', undefined],
  [400, { title: 'Binding', errors: { Email: ['Bad'] } }, 'Binding', { email: ['Bad'] }],
  [403, null, 'Forbidden', undefined],
  [502, 'html', 'Bad Gateway', undefined],
] as const)('ApiError %s %s', async (status, raw, message, fields) => {
  const { http } = await tab()
  fetchMock.mockResolvedValueOnce(typeof raw === 'object' && raw ? Response.json(raw, { status }) : new Response(raw, { status }))
  const error = await http.request('/data').catch(e => e)
  expect(error).toBeInstanceOf(http.ApiError)
  if (!(error instanceof http.ApiError)) throw new Error('Expected ApiError')
  expect(error).toMatchObject({ status, message, raw })
  expect(error.fieldErrors).toEqual(fields)
})

test('NetworkError is distinct', async () => {
  const { http } = await tab()
  fetchMock.mockRejectedValueOnce(new TypeError('offline'))
  const error = await http.request('/data').catch(e => e)
  expect(error).not.toBeInstanceOf(http.ApiError)
  expect(error).toBeInstanceOf(http.NetworkError)
})

test('URI claims and multiple roles', async () => {
  const { store } = await tab()
  const prefix = 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/'
  store.setTokens(pair('A', 1, {
    [prefix + 'nameidentifier']: 'A',
    [prefix + 'emailaddress']: 'a@example.invalid',
    'http://schemas.microsoft.com/ws/2008/06/identity/claims/role': ['Doctor', 'Patient'],
  }))
  expect(store.getUser()).toEqual({ id: 'A', roles: ['Doctor', 'Patient'], email: 'a@example.invalid' })
})

test.each(['sub', 'nameid'])('short %s and role string', async key => {
  const { store } = await tab()
  store.setTokens(pair('A', 1, { [key]: 'A', role: 'Patient', email: 'a@example.invalid' }))
  expect(store.getUser()).toEqual({ id: 'A', roles: ['Patient'], email: 'a@example.invalid' })
})

test('reject malformed JWT or invalid claims before storing', async () => {
  const { store } = await tab()
  for (const payload of [{ sub: 'A' }, { role: 'Patient' }, { sub: 'A', role: [] }, { sub: 'A', role: [3] }]) {
    expect(() => store.setTokens(pair('A', 1, payload))).toThrow()
  }
  for (const accessToken of ['bad', 'a.%.b', pair().accessToken.split('.').slice(0, 2).join('.')]) {
    expect(() => store.setTokens({ ...pair(), accessToken })).toThrow()
  }
  expect(store.getUser()).toBeNull()
  expect(values.size).toBe(0)
})

test('shared refresh and one retry maximum without locks', async () => {
  vi.stubGlobal('navigator', {})
  const { store, http } = await tab()
  store.setTokens(pair())
  let rotations = 0
  fetchMock.mockImplementation(async url => {
    if (!url.endsWith('/refresh')) return response(401)
    rotations++
    return Response.json(pair('A', 2))
  })
  const results = await Promise.allSettled([http.request('/a'), http.request('/b')])
  expect(results.every(r => r.status === 'rejected' && r.reason.status === 401)).toBe(true)
  expect(rotations).toBe(1)
  expect(fetchMock).toHaveBeenCalledTimes(5)
})

test('identity guard adopts new user without replay', async () => {
  const { store, http } = await tab()
  store.setTokens(pair())
  fetchMock.mockResolvedValueOnce(response(401)).mockResolvedValueOnce(Response.json(pair('B')))
  const error = await http.request('/data').catch(e => e)
  expect(store.getUser()?.id).toBe('B')
  expect(error).toBeInstanceOf(http.SessionChanged)
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

test('logout clears locally when offline', async () => {
  const { store, auth } = await tab()
  store.setTokens(pair())
  fetchMock.mockRejectedValueOnce(new TypeError('offline'))
  await expect(auth.logout()).resolves.toBeUndefined()
  expect(store.getUser()).toBeNull()
  expect(values.size).toBe(0)
})

test('400 rejects refresh definitively', async () => {
  const { store, http } = await tab()
  store.setTokens(pair())
  fetchMock.mockResolvedValueOnce(response(400))
  await expect(http.refresh()).rejects.toMatchObject({ status: 400 })
  expect(store.getUser()).toBeNull()
  expect(values.size).toBe(0)
})

test('register uses confirmed contract', async () => {
  const { api } = await tab()
  const data = { role: 'Doctor' as const, email: 'd@example.invalid', password: '' }
  fetchMock.mockResolvedValueOnce(Response.json(pair()))
  const result = await api.register(data)
  const [url, init] = fetchMock.mock.calls[0]
  expect(url).toBe('https://example.invalid/api/auth/register')
  expect(init.method).toBe('POST')
  expect(bodyOf(init)).toEqual(data)
  expect(result.expiresAtUtc).toBe(pair().expiresAtUtc)
})

test('logout times out at five seconds including refresh', async () => {
  const { store, auth } = await tab()
  vi.useFakeTimers()
  store.setTokens(pair())
  fetchMock.mockResolvedValueOnce(response(401)).mockImplementationOnce(() => new Promise(() => {}))
  let finished = false
  const logout = auth.logout().then(() => { finished = true })
  await vi.advanceTimersByTimeAsync(4999)
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(finished).toBe(false)
  await vi.advanceTimersByTimeAsync(1)
  expect(finished).toBe(true)
  await logout
  expect(values.size).toBe(0)
  expect(store.getUser()).toBeNull()
})

test('startup offline shows retry and restores on recovery', async () => {
  const a = await tab()
  values.set('refreshToken', pair().refreshToken)
  fetchMock.mockRejectedValueOnce(new TypeError('offline')).mockResolvedValueOnce(Response.json(pair('A', 2)))
  a.mount()
  await vi.waitFor(() => expect(stateUpdates).toHaveBeenCalledWith(false, true))
  expect(stateUpdates).toHaveBeenCalledWith(true, false)
  await a.auth.retry()
  expect(stateUpdates).toHaveBeenCalledWith(false, false)
  expect(a.store.getUser()?.id).toBe('A')
})

test('storage logout only clears memory and listener detaches', async () => {
  const a = await tab()
  a.mount()
  await Promise.resolve()
  a.store.setTokens(pair())
  values.delete('refreshToken')
  notify('refreshToken')
  expect(a.store.getUser()).toBeNull()
  expect(values.get('sessionUserId')).toBe('A')
  cleanups.splice(0).forEach(stop => stop())
  a.store.setTokens(pair())
  values.delete('refreshToken')
  notify('refreshToken')
  expect(a.store.getUser()?.id).toBe('A')
})
