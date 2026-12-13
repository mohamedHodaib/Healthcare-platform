// TODO(confirm with backend) Confirm the POST paths before integration.
export const authPaths = {
  login: '/auth/login',
  refresh: '/auth/refresh',
  logout: '/auth/logout',
}

// TODO(confirm with backend) Confirm login, refresh and logout request fields.
export type LoginRequest = { email: string; password: string }
export type RefreshRequest = { refreshToken: string }
export type LogoutRequest = { refreshToken: string }

// TODO(confirm with backend) Confirm login/refresh token fields and empty logout response.
export type TokenPair = { accessToken: string; refreshToken: string }
export type LogoutResponse = void

// TODO(confirm with backend) Confirm JWT claim names and single role format.
export const claims = { id: 'sub', role: 'role', email: 'email' }
export type User = { id: string; role?: string; email?: string }
