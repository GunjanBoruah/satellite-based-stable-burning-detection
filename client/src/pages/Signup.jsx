import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, Flame, ShieldCheck } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function Signup() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '', role: 'user' })
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  function change(event) { setForm({ ...form, [event.target.name]: event.target.value }) }
  async function submit(event) {
    event.preventDefault()
    setError('')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return setError('Enter a valid email address.')
    if (!/^[+()\d\s-]{8,18}$/.test(form.phone)) return setError('Enter a valid mobile number.')
    if (form.password.length < 8) return setError('Password must be at least 8 characters.')
    if (form.password !== form.confirm) return setError('Your passwords do not match.')
    setBusy(true)
    try { await register({ name: form.name, email: form.email, phone: form.phone, password: form.password, role: 'user' }); navigate('/dashboard') }
    catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }
  return <div className="auth-page signup-page"><div className="auth-visual signup-visual"><div className="auth-brand"><div className="brand-symbol"><Flame size={20} fill="currentColor" /></div><span>fieldwatch</span></div><div className="auth-visual-content"><div className="live-tag"><span className="pulse-dot" /> DISTRICT RESPONSE NETWORK</div><h1>Local action.<br /><em>Lasting impact.</em></h1><p>Join district teams turning timely observations into coordinated, on-the-ground response.</p><div className="trust-list"><span><ShieldCheck size={17} /> Secure officer access</span><span><ShieldCheck size={17} /> Verified role permissions</span><span><ShieldCheck size={17} /> Accountable reporting</span></div></div><div className="auth-visual-bottom">SATELLITE-ASSISTED MONITORING <span>·</span> PUNJAB, INDIA</div><div className="visual-orbit orbit-one" /><div className="visual-orbit orbit-two" /></div><div className="auth-form-side signup-form-side"><div className="auth-mobile-brand"><div className="brand-symbol"><Flame size={18} fill="currentColor" /></div>fieldwatch</div><div className="auth-form-wrap"><div className="form-kicker">GET STARTED</div><h2>Create your account</h2><p className="auth-subtitle">Register as a district officer or response team member.</p><form onSubmit={submit} className="auth-form signup-form"><div className="form-two-col"><div><label>Full name</label><input className="plain-input" name="name" placeholder="Your full name" value={form.name} onChange={change} required minLength={2} /></div><div><label>Mobile number</label><input className="plain-input" name="phone" type="tel" placeholder="+91 98765 43210" value={form.phone} onChange={change} required /></div></div><label>Email address</label><input className="plain-input" name="email" type="email" placeholder="you@department.gov.in" value={form.email} onChange={change} required /><label>Account type</label><select className="plain-input" name="role" value="user" disabled><option value="user">District officer / user</option></select><small className="field-help">Administrator access is provisioned securely by your system administrator.</small><label>Password</label><div className="password-input"><input className="plain-input" name="password" type={show ? 'text' : 'password'} placeholder="At least 8 characters" value={form.password} onChange={change} required minLength={8} /><button type="button" className="field-icon-action" onClick={() => setShow(!show)} aria-label="Toggle password visibility">{show ? <EyeOff size={17} /> : <Eye size={17} />}</button></div><label>Confirm password</label><input className="plain-input" name="confirm" type={show ? 'text' : 'password'} placeholder="Re-enter your password" value={form.confirm} onChange={change} required />{error && <div className="form-error">{error}</div>}<button className="primary-btn auth-submit" disabled={busy}>{busy ? <span className="spinner" /> : <>Create account <ArrowRight size={17} /></>}</button></form><p className="auth-switch">Already registered? <Link to="/login">Sign in</Link></p><div className="auth-secure"><ShieldCheck size={15} /> Your information is protected and encrypted</div></div></div></div>
}
