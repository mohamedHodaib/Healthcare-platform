import { afterAll, expect, test, vi } from 'vitest'
import { ApiError, NetworkError } from '@/api/httpClient'
import { getLoginErrors, getRedirectTarget } from '../loginHelpers'

vi.hoisted(() => vi.stubEnv('VITE_API_BASE_URL', 'https://example.invalid'))
afterAll(() => vi.unstubAllEnvs())

const errors = [
  ['401 hides server text', new ApiError(401, { error: 'Invalid credentials.' }),
    { form: 'Email or password is incorrect.', fields: {} }],
  ['500 hides internal details', new ApiError(500, { error: 'SQL exception at UsersRepository' }),
    { form: 'Server problem. Please try again later.', fields: {} }],
  ['400 maps the first email and password messages', new ApiError(400, {
    Errors: { Email: ['Invalid email', 'Ignored'], Password: ['Required', 'Ignored'] },
  }), { fields: { email: 'Invalid email', password: 'Required' } }],
  ['400 puts unknown keys on the form', new ApiError(400, { errors: { Account: ['Locked'] } }),
    { form: 'Locked', fields: {} }],
  ['400 without fields uses the API message', new ApiError(400, { error: 'Bad input' }),
    { form: 'Bad input', fields: {} }],
  ['429 shows the attempt limit', new ApiError(429, null),
    { form: 'Too many attempts. Please try again later.', fields: {} }],
  ['NetworkError shows connection advice', new NetworkError(new Error('offline')),
    { form: "Can't reach the server. Check your connection and try again.", fields: {} }],
  ['thrown string uses generic message', 'unexpected',
    { form: 'Something went wrong. Please try again.', fields: {} }],
  ['undefined uses generic message', undefined,
    { form: 'Something went wrong. Please try again.', fields: {} }],
] as const

test.each(errors)('%s', (_, error, expected) => {
  expect(getLoginErrors(error)).toEqual(expected)
})

const redirects = [
  ['keeps internal path', { from: { pathname: '/appointments' } }, '/appointments'],
  ['keeps query and hash', { from: { pathname: '/a', search: '?page=2', hash: '#next' } }, '/a?page=2#next'],
  ['defaults missing state to home', undefined, '/'],
  ['defaults string state to home', '/a', '/'],
  ['rejects protocol-relative URL', { from: { pathname: '//evil.com' } }, '/'],
  ['rejects absolute URL', { from: { pathname: 'https://evil.com' } }, '/'],
  ['rejects login', { from: { pathname: '/login' } }, '/'],
  ['rejects nested login', { from: { pathname: '/login/x' } }, '/'],
  ['rejects non-string pathname', { from: { pathname: 12 } }, '/'],
  ['rejects backslash at the start', { from: { pathname: '/\\evil.com' } }, '/'],
  ['rejects backslash inside the path', { from: { pathname: '/a\\b' } }, '/'],
  ['drops search without a question mark', { from: { pathname: '/a', search: 'x', hash: '' } }, '/a'],
  ['drops hash without a number sign', { from: { pathname: '/a', search: '', hash: 'x' } }, '/a'],
  ['keeps a valid search without a hash', { from: { pathname: '/a', search: '?p=1' } }, '/a?p=1'],
  ['keeps a valid hash without a search', { from: { pathname: '/a', hash: '#top' } }, '/a#top'],
  ['allows paths that only start with the word login', { from: { pathname: '/login-help' } }, '/login-help'],
  ['ignores non-string search and hash', { from: { pathname: '/a', search: 5, hash: {} } }, '/a'],
] as const

test.each(redirects)('%s', (_, state, expected) => {
  expect(getRedirectTarget(state)).toBe(expected)
})
