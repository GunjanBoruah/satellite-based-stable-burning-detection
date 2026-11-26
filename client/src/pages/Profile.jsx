import { useState } from 'react'
import { LockKeyhole, Save, ShieldCheck, UserRound } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { api } from '../services/api'
import { getUserInitials, getUserRoleLabel } from '../utils/userDisplay'

export default function Profile() {
  const { user, logout } = useAuth()
  const [name, setName] = useState(user?.name || '')
  const [phone, setPhone] = useState(user?.phone || '')
  const [notice, setNotice] = useState('')
  async function save(event) {
    event.preventDefault()
    try {
      const result = await api('/auth/profile', { method: 'PUT', body: JSON.stringify({ name, phone }) })
      const updated = result.user || result
      const storage = localStorage.getItem('fieldwatch_token') ? localStorage : sessionStorage
      storage.setItem('fieldwatch_user', JSON.stringify(updated))
      window.location.reload()
    } catch (error) { setNotice(error.message) }
  }
  return <section className="page-enter"><div className="page-heading"><div><p className="eyebrow">ACCOUNT PREFERENCES</p><h1>My profile</h1><p className="muted">Manage your personal information and account access.</p></div></div><div className="profile-layout"><div className="panel profile-card"><div className="profile-avatar">{getUserInitials(user)}</div><h2>{user?.name}</h2><p>{user?.email}</p><span className="role-pill"><ShieldCheck size={14} />{getUserRoleLabel(user)}</span><div className="profile-card-divider" /><div className="profile-meta"><span>Account status</span><b><i className="sample-led" /> Active</b></div><div className="profile-meta"><span>Access level</span><b>{user?.role === 'admin' ? 'Full administration' : 'Field response'}</b></div></div><div className="panel profile-form-panel"><div className="panel-heading"><div><h3>Personal information</h3><p>Update your account details</p></div><UserRound size={19} className="profile-form-icon" /></div><form onSubmit={save} className="modal-form profile-form"><label>Full name<input className="plain-input" required minLength={2} value={name} onChange={e => setName(e.target.value)} /></label><label>Email address<input className="plain-input" type="email" value={user?.email || ''} disabled /></label><label>Mobile number<input className="plain-input" value={phone} onChange={e => setPhone(e.target.value)} /></label><label>Assigned role<input className="plain-input" value={user?.role || 'user'} disabled /></label>{notice && <p className="form-error">{notice}</p>}<button className="primary-btn"><Save size={15} /> Save changes</button></form></div><div className="panel profile-security"><div className="security-icon"><LockKeyhole size={18} /></div><div><h3>Account security</h3><p>Keep your account credentials private. Contact your administrator if you suspect unauthorized access.</p></div><button className="outline-btn" onClick={logout}>Sign out</button></div></div></section>
}
