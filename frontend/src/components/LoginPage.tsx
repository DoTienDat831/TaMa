import { useState, type FormEvent, type Dispatch, type SetStateAction } from 'react'
import { Eye, EyeOff } from 'lucide-react'

type Props = {
  email: string
  setEmail: Dispatch<SetStateAction<string>>
  password: string
  setPassword: Dispatch<SetStateAction<string>>
  fullName: string
  setFullName: Dispatch<SetStateAction<string>>
  rememberMe: boolean
  setRememberMe: Dispatch<SetStateAction<boolean>>
  isRegistering: boolean
  setIsRegistering: Dispatch<SetStateAction<boolean>>
  error: string
  isLoading: boolean
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}

export default function LoginPage({
  email,
  setEmail,
  password,
  setPassword,
  fullName,
  setFullName,
  rememberMe,
  setRememberMe,
  isRegistering,
  setIsRegistering,
  error,
  isLoading,
  onSubmit,
}: Props) {
  const [showPassword, setShowPassword] = useState(false)

  return (
    <main className="login-page">
      <div className="login-art">
        <div className="art-grid" />

        <div className="art-copy">
          <div className="brand brand-light">
            <span className="brand-mark">t</span>
            <span>Tama</span>
          </div>

          <h1>
            Make room for
            <br />
            <span>what matters.</span>
          </h1>

          <p>
            Bring your tasks, plans, and people together
            in one calm, clear space.
          </p>

          <div className="art-card">
            <div className="art-card-top">
              <span className="art-dot" />
              TODAY'S FOCUS
              <span className="art-check">✓</span>
            </div>

            <div className="art-task-line wide" />
            <div className="art-task-line" />

            <div className="art-progress">
              <span />
            </div>

            <div className="art-card-foot">
              <span>3 of 5 tasks complete</span>
              <span>60%</span>
            </div>
          </div>
        </div>

        <div className="art-orb orb-one" />
        <div className="art-orb orb-two" />
      </div>

      <section className="login-panel">
        <div className="login-content">
          <div className="brand brand-dark">
            <span className="brand-mark">t</span>
            <span>Tama</span>
          </div>

          <div className="login-heading">
            <span className="eyebrow">
              {isRegistering ? 'GET STARTED' : 'WELCOME BACK'}
            </span>

            <h2>{isRegistering ? 'Create your account.' : 'Good to see you.'}</h2>

            <p>
              {isRegistering
                ? 'Create an account to start organizing your work.'
                : 'Sign in to pick up where you left off.'}
            </p>
          </div>

          <form onSubmit={onSubmit} className="login-form">
            {isRegistering && (
              <div className="login-field">
                <label htmlFor="fullName">Full name</label>
                <input
                  id="fullName"
                  autoComplete="name"
                  placeholder="e.g. Alex Nguyen"
                  value={fullName}
                  onChange={event => setFullName(event.target.value)}
                  required
                />
              </div>
            )}

            <div className="login-field">
              <label htmlFor="email">Email address</label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={event => setEmail(event.target.value)}
                required
              />
            </div>

            <div className="login-field">
              <label htmlFor="password">Password</label>
              <div className="password-input-wrap">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isRegistering ? 'new-password' : 'current-password'}
                  placeholder={isRegistering ? 'At least 8 characters' : 'Enter your password'}
                  minLength={isRegistering ? 8 : undefined}
                  value={password}
                  onChange={event => setPassword(event.target.value)}
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword(value => !value)}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {isRegistering && (
                <span className="field-hint">Use at least 8 characters.</span>
              )}
            </div>

            {!isRegistering && (
              <div className="form-meta">
                <label className="remember">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={event => setRememberMe(event.target.checked)}
                  />
                  <span>Remember me</span>
                </label>
              </div>
            )}

            {error && <p className="form-error" role="alert">{error}</p>}

            <button
              type="submit"
              className="primary-button login-submit"
              disabled={isLoading}
            >
              {isLoading ? 'Please wait…' : isRegistering ? 'Create account' : 'Sign in'}
              <span>→</span>
            </button>
          </form>

          <p className="login-foot">
            {isRegistering ? 'Already have an account? ' : 'New to Tama? '}
            <button
              type="button"
              className="text-button"
              onClick={() => setIsRegistering(value => !value)}
            >
              {isRegistering ? 'Sign in' : 'Create account'}
            </button>
          </p>

          <div className="login-legal">
            © 2026 Tama ·{' '}
            <a href="#privacy">Privacy</a>
            {' · '}
            <a href="#terms">Terms</a>
          </div>
        </div>
      </section>
    </main>
  )
}
