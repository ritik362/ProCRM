import { CalendarDays } from 'lucide-react'
import FollowUpList from '../components/FollowUpList.jsx'
import LeadConversionCard from '../components/LeadConversionCard.jsx'
import RecentLeadsTable from '../components/RecentLeadsTable.jsx'
import SalesOverview from '../components/SalesOverview.jsx'
import StatCard from '../components/StatCard.jsx'
import WeeklyActivity from '../components/WeeklyActivity.jsx'
import { stats } from '../utils/dashboardData.js'

function DashboardPage({ searchQuery }) {
  return (
    <div className="dashboard-page">
      <div className="dashboard-intro">
        <div>
          <p className="intro-date">Tuesday, December 2, 2026</p>
          <p className="intro-message">Here&apos;s what&apos;s happening with your sales team today.</p>
        </div>
        <div className="date-range">
          <CalendarDays size={16} aria-hidden="true" />
          <span>Last 30 days</span>
        </div>
      </div>

      <section aria-label="Key performance indicators" className="stats-grid">
        {stats.map((stat) => (
          <StatCard key={stat.label} {...stat} />
        ))}
      </section>

      <section aria-label="Sales analytics" className="analytics-grid">
        <SalesOverview />
        <div className="analytics-side">
          <LeadConversionCard />
          <WeeklyActivity />
        </div>
      </section>

      <section aria-label="Recent leads and follow-ups" className="activity-grid">
        <RecentLeadsTable searchQuery={searchQuery} />
        <FollowUpList />
      </section>
    </div>
  )
}

export default DashboardPage
