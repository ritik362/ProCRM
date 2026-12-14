import { useState } from 'react'
import { Bell, Check, Menu, Search } from 'lucide-react'

function TopNavbar({
  title,
  searchQuery,
  onSearchChange,
  onMenuClick,
  showSearch = true,
}) {
  const [showNotifications, setShowNotifications] = useState(false)

  return (
    <header className="topbar">
      <div className="topbar-heading">
        <button
          aria-label="Open navigation menu"
          className="icon-button mobile-menu-button"
          onClick={onMenuClick}
          type="button"
        >
          <Menu size={20} aria-hidden="true" />
        </button>
        <div>
          <p className="topbar-eyebrow">Good morning, Alex</p>
          <h1 className="topbar-title">{title}</h1>
        </div>
      </div>

      <div className="topbar-actions">
        {showSearch && (
          <label className="search-field">
            <Search size={17} aria-hidden="true" />
            <span className="sr-only">Search leads</span>
            <input
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search leads..."
              type="search"
              value={searchQuery}
            />
            <kbd>⌘ K</kbd>
          </label>
        )}

        <div className="notification-wrap">
          <button
            aria-expanded={showNotifications}
            aria-label="Notifications"
            className={`icon-button notification-button ${showNotifications ? 'icon-button--selected' : ''}`}
            onClick={() => setShowNotifications((shown) => !shown)}
            type="button"
          >
            <Bell size={19} aria-hidden="true" />
            <span className="notification-dot" />
          </button>
          {showNotifications && (
            <div className="notification-popover">
              <div className="popover-heading">
                <strong>Notifications</strong>
                <span className="unread-label">2 new</span>
              </div>
              <div className="notification-item">
                <span className="notification-icon notification-icon--blue">
                  <Check size={15} aria-hidden="true" />
                </span>
                <span>
                  <strong>Deal moved to proposal</strong>
                  <small>Olivia Rhye · 20 min ago</small>
                </span>
              </div>
              <div className="notification-item">
                <span className="notification-icon notification-icon--amber">
                  <Bell size={15} aria-hidden="true" />
                </span>
                <span>
                  <strong>Follow-up due today</strong>
                  <small>Phoenix Baker · 1 hr ago</small>
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="topbar-divider" />
        <div className="topbar-user">
          <span className="avatar avatar--profile">AM</span>
          <span className="topbar-user-copy">
            <strong>Alex Morgan</strong>
            <small>Sales Manager</small>
          </span>
        </div>
      </div>
    </header>
  )
}

export default TopNavbar
