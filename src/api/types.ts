export const authPaths = {
  login: '/api/auth/login',
  register: '/api/auth/register',
  refresh: '/api/auth/refresh',
  logout: '/api/auth/logout',
}

export type LoginRequest = { email: string; password: string }
export type RegisterRequest = LoginRequest & { role: 'Patient' | 'Doctor' }
export type RefreshRequest = { refreshToken: string }
export type LogoutRequest = { refreshToken: string }
export type AuthResult = { accessToken: string; refreshToken: string; expiresAtUtc: string }
export type User = { id: string; roles: string[]; email?: string }

export const claims = {
  id: 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier',
  email: 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress',
  role: 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role',
}
