import { useEffect, useState } from 'react'
import './dashboard.css'
import AppShell from './layouts/AppShell.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import CustomersPage from './pages/CustomersPage.jsx'
import ContactsPage from './pages/ContactsPage.jsx'
import LeadsPage from './pages/LeadsPage.jsx'
import SectionPage from './pages/SectionPage.jsx'
import TasksPage from './pages/TasksPage.jsx'
import { navigationItems } from './utils/dashboardData.js'

function getCurrentPage() {
  const pageId = window.location.hash.slice(1)
  return navigationItems.some((item) => item.id === pageId)
    ? pageId
    : 'dashboard'
}

function App() {
  const [currentPage, setCurrentPage] = useState(getCurrentPage)
  const [searchQuery, setSearchQuery] = useState('')
  const activePage = navigationItems.find((item) => item.id === currentPage)

  useEffect(() => {
    const handleHashChange = () => {
      setCurrentPage(getCurrentPage())
    }

    if (!window.location.hash) {
      window.history.replaceState(null, '', '#dashboard')
    }

    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  return (
    <AppShell
      activePage={currentPage}
      pageTitle={activePage?.label ?? 'Dashboard'}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      showSearch={currentPage !== 'leads' && currentPage !== 'customers' && currentPage !== 'contacts' && currentPage !== 'tasks'}
    >
      {currentPage === 'dashboard' ? (
        <DashboardPage searchQuery={searchQuery} />
      ) : currentPage === 'leads' ? (
        <LeadsPage
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />
      ) : currentPage === 'customers' ? (
        <CustomersPage />
      ) : currentPage === 'contacts' ? (
        <ContactsPage />
      ) : currentPage === 'tasks' ? (
        <TasksPage />
      ) : (
        <SectionPage page={activePage} />
      )}
    </AppShell>
  )
}

export default App
