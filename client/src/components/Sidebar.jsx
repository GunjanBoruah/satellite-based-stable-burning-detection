import {
  Activity,
  Bell,
  CircleHelp,
  ClipboardList,
  FileBarChart2,
  Flame,
  LayoutDashboard,
  LogOut,
  Map,
  ShieldCheck,
  UserRound,
  UsersRound,
  X,
} from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { getUserDisplayName, getUserInitials, getUserRoleLabel } from '../utils/userDisplay'

export default function Sidebar({ mobileOpen = false, onClose }) {
  const { user, logout } = useAuth()
  const admin = user?.role === 'admin'

  const links = admin
    ? [
        ['/admin/dashboard', 'Overview', LayoutDashboard],
        ['/map', 'Satellite Map', Map],
        ['/incidents', 'All Incidents', ClipboardList, '24'],
        ['/reports', 'District Reports', FileBarChart2],
        ['/users', 'User Management', UsersRound],
      ]
    : [
        ['/user/dashboard', 'My Dashboard', LayoutDashboard],
        ['/assignments', 'Assigned Incidents', ClipboardList],
        ['/map', 'Satellite Map', Map],
        ['/reports', 'My Reports', FileBarChart2],
      ]

  const initials = getUserInitials(user)
  const displayName = getUserDisplayName(user)
  const roleLabel = getUserRoleLabel(user)

  return (
    <aside
      className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}
      aria-label="Primary navigation"
    >
      {/* Brand header */}
      <div className="brand">
        <div className="brand-symbol" aria-hidden="true">
          <Flame size={17} strokeWidth={2} />
        </div>
        <div className="brand-text">
          <span className="brand-name">Fieldwatch</span>
          <span className="brand-sub">Satellite Intelligence</span>
        </div>
        {onClose && (
          <button
            type="button"
            className="sidebar-close"
            onClick={onClose}
            aria-label="Close navigation"
          >
            <X size={17} strokeWidth={1.75} />
          </button>
        )}
      </div>

      <div className="workspace-label">Workspace</div>

      {/* Main navigation */}
      <nav className="nav-links" aria-label="Workspace">
        {links.map(([href, label, Icon, count]) => (
          <NavLink
            key={href}
            to={href}
            onClick={onClose}
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <Icon size={17} strokeWidth={1.75} />
            <span>{label}</span>
            {count && <span className="nav-count">{count}</span>}
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-divider" />
      <div className="workspace-label">Personal</div>

      <nav className="nav-links" aria-label="Personal">
        <NavLink
          to="/notifications"
          onClick={onClose}
          className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
        >
          <Bell size={17} strokeWidth={1.75} />
          <span>Notifications</span>
          <i className="unread-dot" aria-hidden="true" />
        </NavLink>

        <NavLink
          to="/profile"
          onClick={onClose}
          className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
        >
          <UserRound size={17} strokeWidth={1.75} />
          <span>My Profile</span>
        </NavLink>
      </nav>

      <div className="sidebar-spacer" />

      {/* Monitoring status */}
      <div className="sidebar-status">
        <div className="status-icon" aria-hidden="true">
          <Activity size={15} strokeWidth={1.75} />
        </div>
        <div>
          <b>Satellite data source</b>
          <span>NASA FIRMS NRT · check map status</span>
        </div>
      </div>

      <a className="help-link" href="mailto:support@fieldwatch.local">
        <CircleHelp size={16} strokeWidth={1.75} />
        <span>Help &amp; support</span>
      </a>

      {/* Account footer */}
      <div className="user-mini">
        <div className="avatar" aria-hidden="true">
          {initials}
        </div>
        <div className="user-mini-details">
          <b>{displayName}</b>
          <span>{roleLabel}</span>
        </div>
        <button
          type="button"
          className="icon-btn logout-btn"
          onClick={logout}
          title="Sign out"
          aria-label="Sign out"
        >
          <LogOut size={16} strokeWidth={1.75} />
        </button>
      </div>

      <div className="secure-note">
        <ShieldCheck size={13} strokeWidth={1.75} />
        <span>Secure government workspace</span>
      </div>
    </aside>
  )
}
