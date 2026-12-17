import { useState, type SubmitEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Navigate, useLocation } from 'react-router-dom'
import { getLoginErrors, getRedirectTarget, loginMessages } from '@/features/auth/loginHelpers'
import { useAuth } from '@/features/auth/useAuth'

export function LoginPage() {
  const { login, user, isInitializing } = useAuth()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const mutation = useMutation({
    mutationFn: login,
    networkMode: 'always',
    gcTime: 0,
    onError: () => setPassword(''),
    onSettled: (_, __, credentials) => {
      // TanStack Query retains mutation variables while the form is mounted.
      credentials.password = ''
    },
  })

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (mutation.isPending) return
    mutation.mutate({ email: email.trim(), password })
  }

  if (isInitializing) return <p>{loginMessages.loading}</p>
  if (user) return <Navigate to={getRedirectTarget(location.state)} replace />

  const errors = mutation.isError ? getLoginErrors(mutation.error) : undefined
  const fields = errors?.fields
  return (
    <main>
      <h1>{loginMessages.title}</h1>
      <form onSubmit={handleSubmit}>
        {errors?.form && <p role="alert">{errors.form}</p>}
        <div>
          <label htmlFor="email">{loginMessages.email}</label>
          <input
            id="email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={event => setEmail(event.target.value)}
            aria-invalid={!!fields?.email}
            aria-describedby={fields?.email ? 'email-error' : undefined}
          />
          {fields?.email && <p id="email-error">{fields.email}</p>}
        </div>
        <div>
          <label htmlFor="password">{loginMessages.password}</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={event => setPassword(event.target.value)}
            aria-invalid={!!fields?.password}
            aria-describedby={fields?.password ? 'password-error' : undefined}
          />
          {fields?.password && <p id="password-error">{fields.password}</p>}
        </div>
        <button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? loginMessages.pending : loginMessages.title}
        </button>
      </form>
    </main>
  )
}
