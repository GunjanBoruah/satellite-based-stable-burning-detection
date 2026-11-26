import { useEffect, useRef, useState } from 'react'
import { Bell, ChevronDown, LogOut, Menu, Search, UserRound, X } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { getUserDisplayName, getUserInitials, getUserRoleLabel } from '../utils/userDisplay'

const pageNames = {
  '/dashboard': 'Overview',
  '/admin/dashboard': 'Admin Overview',
  '/user/dashboard': 'My Dashboard',
  '/map': 'Satellite Map',
  '/incidents': 'Incident Management',
  '/assignments': 'Assigned Incidents',
  '/reports': 'Reports & Analytics',
  '/users': 'User Management',
  '/notifications': 'Notifications',
  '/profile': 'My Profile',
  '/settings': 'Settings',
}

export default function Topbar({ menuOpen = false, onMenuToggle }) {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuth()

  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const profileMenuRef = useRef(null)
  const profileButtonRef = useRef(null)
  const searchInputRef = useRef(null)

  const title = pageNames[location.pathname] || 'Overview'
  const admin = user?.role === 'admin'
  const initials = getUserInitials(user)
  const displayName = getUserDisplayName(user)
  const roleLabel = getUserRoleLabel(user)

  // Close dropdown when navigating to another route
  useEffect(() => {
    setDropdownOpen(false)
  }, [location.pathname])

  // Close profile dropdown on outside click or Escape key
  useEffect(() => {
    if (!dropdownOpen) return

    function handlePointerDown(event) {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) {
        setDropdownOpen(false)
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setDropdownOpen(false)
        profileButtonRef.current?.focus()
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [dropdownOpen])

  // Global Cmd/Ctrl + K shortcut to focus topbar search
  useEffect(() => {
    function handleShortcut(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchInputRef.current?.focus()
      }
    }

    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])

  function handleSearchSubmit(event) {
    event.preventDefault()
    const trimmed = searchQuery.trim()
    navigate(trimmed ? `/incidents?q=${encodeURIComponent(trimmed)}` : '/incidents')
  }

  function handleProfileNavigate() {
    setDropdownOpen(false)
    navigate('/profile')
  }

  function handleLogout() {
    setDropdownOpen(false)
    logout()
  }

  return (
    <header className="topbar">
      <div className="topbar-left">
        {onMenuToggle && (
          <button
            type="button"
            className="mobile-menu-btn"
            onClick={onMenuToggle}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
          >
            <Menu size={18} strokeWidth={1.75} />
          </button>
        )}

        <div className="breadcrumb" aria-label="Current page">
          <span className="crumb-brand">Fieldwatch</span>
          <span className="crumb-slash" aria-hidden="true">/</span>
          <span className="crumb-current">{title}</span>
        </div>
      </div>

      <div className="topbar-actions">
        {/* Global search */}
        <form className="global-search" onSubmit={handleSearchSubmit} role="search">
          <Search size={15} strokeWidth={1.75} />
          <input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={event => setSearchQuery(event.target.value)}
            placeholder="Search incidents, districts…"
            aria-label="Search incidents or districts"
          />
          {searchQuery ? (
            <button
              type="button"
              className="search-clear-btn"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
            >
              <X size={13} strokeWidth={1.75} />
            </button>
          ) : (
            <kbd aria-hidden="true">⌘K</kbd>
          )}
        </form>

        {/* Notifications */}
        <Link
          className="top-icon"
          to="/notifications"
          aria-label="Notifications"
          title="Notifications"
        >
          <Bell size={17} strokeWidth={1.75} />
          <i className="top-icon-dot" aria-hidden="true" />
        </Link>

        <div className="top-separator" aria-hidden="true" />

        {admin && <span className="topbar-role-pill">Admin</span>}

        {/* Profile menu */}
        <div className="profile-menu-wrap" ref={profileMenuRef}>
          <button
            ref={profileButtonRef}
            type="button"
            className="top-profile-btn"
            onClick={() => setDropdownOpen(prev => !prev)}
            aria-haspopup="menu"
            aria-expanded={dropdownOpen}
            aria-label="Account menu"
          >
            <div className="avatar small-avatar" aria-hidden="true">
              {initials}
            </div>
            <span className="top-profile-name">{displayName}</span>
            <ChevronDown
              size={14}
              strokeWidth={1.75}
              className={`top-profile-chevron ${dropdownOpen ? 'rotated' : ''}`}
            />
          </button>

          {dropdownOpen && (
            <div className="profile-dropdown" role="menu" aria-label="Account options">
              <div className="profile-dropdown-header">
                <div className="avatar profile-dropdown-avatar" aria-hidden="true">
                  {initials}
                </div>
                <div className="profile-dropdown-meta">
                  <strong>{displayName}</strong>
                  {user?.email && <span>{user.email}</span>}
                  <span className="profile-dropdown-role">{roleLabel}</span>
                </div>
              </div>

              <div className="profile-dropdown-divider" />

              <button
                type="button"
                role="menuitem"
                className="profile-dropdown-item"
                onClick={handleProfileNavigate}
              >
                <UserRound size={15} strokeWidth={1.75} />
                <span>My Profile</span>
              </button>

              <div className="profile-dropdown-divider" />

              <button
                type="button"
                role="menuitem"
                className="profile-dropdown-item profile-dropdown-logout"
                onClick={handleLogout}
              >
                <LogOut size={15} strokeWidth={1.75} />
                <span>Logout</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
