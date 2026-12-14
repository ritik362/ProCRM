import { ArrowLeft, CircleHelp } from 'lucide-react'
import FollowUpList from '../components/FollowUpList.jsx'
import LeadConversionCard from '../components/LeadConversionCard.jsx'
import SalesOverview from '../components/SalesOverview.jsx'
import WeeklyActivity from '../components/WeeklyActivity.jsx'

const pageDescriptions = {
  leads: 'Review every opportunity and keep your sales pipeline moving.',
  customers: 'Keep customer relationships, account history, and key details in one place.',
  contacts: 'Find the people behind every account and conversation.',
  tasks: 'Stay on top of priorities and keep work moving across your team.',
  'follow-ups': 'Make every customer conversation count with timely follow-ups.',
  reports: 'Explore the activity and performance behind your sales results.',
  settings: 'Manage your workspace preferences and team experience.',
}

function SectionPage({ page }) {
  const Icon = page?.icon ?? CircleHelp

  if (page?.id === 'follow-ups') {
    return (
      <div className="section-page">
        <SectionIntro page={page} />
        <div className="section-followups">
          <FollowUpList showAllLink={false} />
        </div>
      </div>
    )
  }

  if (page?.id === 'reports') {
    return (
      <div className="section-page">
        <SectionIntro page={page} />
        <div className="analytics-grid section-analytics">
          <SalesOverview />
          <div className="analytics-side">
            <LeadConversionCard />
            <WeeklyActivity />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="section-page">
      <SectionIntro page={page} />
      <section className="panel workspace-placeholder">
        <div className="placeholder-icon"><Icon size={23} strokeWidth={1.8} aria-hidden="true" /></div>
        <div className="placeholder-copy">
          <p className="panel-kicker">ProCRM workspace</p>
          <h2>{page?.label} workspace</h2>
          <p>
            This section is ready for your team. The dashboard currently uses sample data
            and is not connected to an account or service.
          </p>
          <a className="placeholder-link" href="#dashboard">
            <ArrowLeft size={15} aria-hidden="true" />
            Back to dashboard
          </a>
        </div>
      </section>
    </div>
  )
}

function SectionIntro({ page }) {
  const Icon = page?.icon ?? CircleHelp

  return (
    <div className="section-intro">
      <span className="section-icon"><Icon size={20} strokeWidth={1.8} aria-hidden="true" /></span>
      <div>
        <p className="intro-date">ProCRM workspace</p>
        <p className="intro-message">{pageDescriptions[page?.id] ?? 'Your workspace at a glance.'}</p>
      </div>
    </div>
  )
}

export default SectionPage
