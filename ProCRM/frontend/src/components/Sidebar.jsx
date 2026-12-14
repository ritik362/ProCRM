import { HelpCircle, Layers3 } from 'lucide-react'
import { navigationGroups } from '../utils/dashboardData.js'

function Sidebar({ activePage, isOpen, onNavigate }) {
  return (
    <aside className={`sidebar ${isOpen ? 'sidebar--open' : ''}`}>
      <a className="brand" href="#dashboard" onClick={onNavigate}>
        <span className="brand-mark" aria-hidden="true">
          <Layers3 size={21} strokeWidth={2.25} />
        </span>
        <span className="brand-name">Pro<span>CRM</span></span>
      </a>

      <div className="workspace-switcher">
        <span className="workspace-avatar">A</span>
        <span className="workspace-copy">
          <span className="workspace-label">Workspace</span>
          <span className="workspace-name">Acme Inc.</span>
        </span>
        <span className="workspace-chevron" aria-hidden="true">⌄</span>
      </div>

      <nav className="sidebar-nav" aria-label="Main navigation">
        {navigationGroups.map((group) => (
          <div className="nav-group" key={group.label}>
            <p className="nav-group-label">{group.label}</p>
            {group.items.map(({ id, label, icon: Icon, badge }) => (
              <a
                className={`nav-link ${activePage === id ? 'nav-link--active' : ''}`}
                href={`#${id}`}
                key={id}
                onClick={onNavigate}
                aria-current={activePage === id ? 'page' : undefined}
              >
                <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                <span>{label}</span>
                {badge && <span className="nav-badge">{badge}</span>}
              </a>
            ))}
          </div>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <a className="support-link" href="#settings" onClick={onNavigate}>
          <HelpCircle size={18} strokeWidth={1.8} aria-hidden="true" />
          <span>Help & support</span>
        </a>
        <div className="sidebar-profile">
          <span className="avatar avatar--profile">AM</span>
          <span className="profile-copy">
            <span className="profile-name">Alex Morgan</span>
            <span className="profile-email">alex@procrm.io</span>
          </span>
          <span className="profile-more" aria-hidden="true">···</span>
        </div>
      </div>
    </aside>
  )
}

export default Sidebar
