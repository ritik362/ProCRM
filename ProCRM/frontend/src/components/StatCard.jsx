import { ArrowUpRight } from 'lucide-react'

function StatCard({ change, comparison, icon: Icon, label, tone, value }) {
  return (
    <article className="stat-card">
      <div className={`stat-icon stat-icon--${tone}`}>
        <Icon size={19} strokeWidth={1.9} aria-hidden="true" />
      </div>
      <p className="stat-label">{label}</p>
      <div className="stat-value-row">
        <strong className="stat-value">{value}</strong>
        <span className="stat-change">
          <ArrowUpRight size={14} strokeWidth={2.2} aria-hidden="true" />
          {change}
        </span>
      </div>
      <p className="stat-comparison">{comparison}</p>
    </article>
  )
}

export default StatCard
