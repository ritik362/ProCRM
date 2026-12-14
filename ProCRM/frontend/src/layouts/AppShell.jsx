import { useState } from 'react'
import { X } from 'lucide-react'
import Sidebar from '../components/Sidebar.jsx'
import TopNavbar from '../components/TopNavbar.jsx'

function AppShell({
  activePage,
  children,
  onSearchChange,
  pageTitle,
  searchQuery,
  showSearch = true,
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  function closeSidebar() {
    setSidebarOpen(false)
  }

  return (
    <div className="app-frame">
      {sidebarOpen && (
        <button
          aria-label="Close navigation menu"
          className="sidebar-backdrop"
          onClick={closeSidebar}
          type="button"
        />
      )}
      <Sidebar
        activePage={activePage}
        isOpen={sidebarOpen}
        onNavigate={closeSidebar}
      />
      <div className="app-main">
        <TopNavbar
          onMenuClick={() => setSidebarOpen(true)}
          onSearchChange={onSearchChange}
          searchQuery={searchQuery}
          showSearch={showSearch}
          title={pageTitle}
        />
        <main className="page-main">{children}</main>
        <footer className="app-footer">
          <span>© 2026 ProCRM, Inc.</span>
          <span>Built for better customer relationships</span>
        </footer>
      </div>
      {sidebarOpen && (
        <button
          aria-label="Close navigation"
          className="sidebar-close"
          onClick={closeSidebar}
          type="button"
        >
          <X size={20} aria-hidden="true" />
        </button>
      )}
    </div>
  )
}

export default AppShell
