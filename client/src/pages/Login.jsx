import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, Flame, LockKeyhole, Mail, ShieldCheck, Satellite, Radio, CheckCircle2, UserCheck, Sparkles, AlertCircle } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [values, setValues] = useState({ email: '', password: '', remember: true })
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError('')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
      return setError('Enter a valid email address.')
    }
    if (values.password.length < 8) {
      return setError('Password must be at least 8 characters.')
    }
    setBusy(true)
    try {
      const loggedUser = await login({ email: values.email, password: values.password }, values.remember)
      navigate(loggedUser?.role === 'admin' ? '/admin/dashboard' : '/user/dashboard')
    } catch (err) {
      setError(err.message || 'Login failed. Check your credentials and server connection.')
    } finally {
      setBusy(false)
    }
  }


  return (
    <div className="auth-page">
      {/* Visual Showcase Panel (Left on desktop, hidden on tiny screens) */}
      <div className="auth-visual">
        <div className="auth-brand">
          <div className="brand-symbol">
            <Flame size={20} fill="currentColor" />
          </div>
          <div className="flex flex-col">
            <span className="font-bold tracking-tight text-white text-lg">Fieldwatch</span>
            <span className="text-[9px] tracking-widest text-emerald-300 font-semibold uppercase">Environmental Intelligence</span>
          </div>
        </div>

        <div className="auth-visual-content">
          <div className="live-tag">
            <span className="pulse-dot" /> NASA FIRMS · NEAR-REAL-TIME FIRE DATA
          </div>

          <h1>
            Clearer skies<br />
            start with <em>real-time insight.</em>
          </h1>

          <p>
            Unified command platform for detecting agricultural fire hotspots, verifying field incidents, and coordinating in-situ crop residue management.
          </p>

          {/* Real-time telemetry cards */}
          <div className="telemetry-grid">
            <div className="telemetry-card">
              <div className="telemetry-icon">
                <Satellite size={16} />
              </div>
              <div>
                <b>NASA FIRMS VIIRS Feed</b>
                <span>Near-real-time active-fire observations</span>
              </div>
            </div>

            <div className="telemetry-card">
              <div className="telemetry-icon">
                <Radio size={16} />
              </div>
              <div>
                <b>Global NRT Availability</b>
                <span>Typically within about 3 hours of observation</span>
              </div>
            </div>
          </div>

          <div className="auth-visual-stat">
            <div className="visual-stat-icon">
              <ShieldCheck size={20} />
            </div>
            <div>
              <b>GovCloud & NGT Compliance</b>
              <span>Multi-tiered role permissions & verifiable audit trails</span>
            </div>
          </div>
        </div>

        <div className="auth-visual-bottom">
          <span>PUNJAB & HARYANA MONITORING ZONE</span>
          <span>·</span>
          <span>EARTH OBSERVATION TELEMETRY</span>
        </div>

        <div className="visual-orbit orbit-one" />
        <div className="visual-orbit orbit-two" />
      </div>

      {/* Auth Form Side */}
      <div className="auth-form-side">
        <div className="auth-mobile-brand">
          <div className="brand-symbol">
            <Flame size={20} fill="currentColor" />
          </div>
          <div>
            <span className="font-bold text-slate-800 text-lg">Fieldwatch</span>
            <span className="block text-[9px] uppercase tracking-wider text-slate-400">Satellite Intelligence</span>
          </div>
        </div>

        <div className="auth-form-wrap">
          <div className="auth-form-divider">
            <span>or sign in with credentials</span>
          </div>

          <div className="form-kicker">AUTHORIZED ACCESS</div>
          <h2>Sign in to command center</h2>
          <p className="auth-subtitle">
            Enter your departmental credentials to access satellite telemetry and incident queues.
          </p>

          <form onSubmit={submit} className="auth-form">
            <label>Departmental Email</label>
            <div className="input-icon-wrap">
              <Mail size={17} />
              <input
                type="email"
                autoComplete="email"
                placeholder="officer@department.gov.in"
                value={values.email}
                onChange={e => setValues({ ...values, email: e.target.value })}
                required
              />
            </div>

            <div className="password-label">
              <label>Password</label>
              <a href="mailto:support@fieldwatch.local?subject=Password%20Reset%20Request">
                Forgot password?
              </a>
            </div>

            <div className="input-icon-wrap">
              <LockKeyhole size={17} />
              <input
                type={show ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your security passkey"
                value={values.password}
                onChange={e => setValues({ ...values, password: e.target.value })}
                required
                minLength={8}
              />
              <button
                type="button"
                className="field-icon-action"
                onClick={() => setShow(!show)}
                aria-label={show ? 'Hide password' : 'Show password'}
              >
                {show ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>

            <label className="remember-row">
              <input
                type="checkbox"
                checked={values.remember}
                onChange={e => setValues({ ...values, remember: e.target.checked })}
              />
              <span>Keep session authenticated for 30 days</span>
            </label>

            {error && (
              <div className="form-error" role="alert">
                <AlertCircle size={15} className="flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button className="primary-btn auth-submit" disabled={busy}>
              {busy ? (
                <span className="spinner" />
              ) : (
                <>
                  Enter Workspace <ArrowRight size={17} />
                </>
              )}
            </button>
          </form>

          <p className="auth-switch">
            New district nodal officer? <Link to="/signup">Register departmental account</Link>
          </p>

          <div className="auth-secure">
            <ShieldCheck size={15} /> 256-bit TLS encrypted · Multi-factor authorized
          </div>
        </div>
      </div>
    </div>
  )
}
