import { ArrowRight, CalendarDays, Clock3 } from 'lucide-react'
import { followUps } from '../utils/dashboardData.js'

function FollowUpList({ showAllLink = true }) {
  return (
    <section className="panel followups-panel">
      <div className="panel-heading followups-heading">
        <div>
          <p className="panel-kicker">Stay connected</p>
          <h2 className="panel-title">Upcoming follow-ups</h2>
        </div>
        {showAllLink ? (
          <a className="panel-action" href="#follow-ups" aria-label="View all follow-ups">
            <ArrowRight size={17} aria-hidden="true" />
          </a>
        ) : (
          <span className="followups-count">4 scheduled</span>
        )}
      </div>

      <div className="followup-list">
        {followUps.map((followUp) => (
          <article className="followup-item" key={`${followUp.name}-${followUp.date}`}>
            <span className={`avatar avatar--${followUp.color}`}>{followUp.initials}</span>
            <div className="followup-details">
              <div className="followup-name-row">
                <strong>{followUp.name}</strong>
                <span className={`priority-pill priority-pill--${followUp.priority.toLowerCase()}`}>
                  {followUp.priority}
                </span>
              </div>
              <span className="followup-company">{followUp.company}</span>
              <span className="followup-time">
                <Clock3 size={13} aria-hidden="true" />
                {followUp.date}
              </span>
            </div>
          </article>
        ))}
      </div>
      <a className="calendar-link" href="#tasks">
        <CalendarDays size={15} aria-hidden="true" />
        Open calendar
        <ArrowRight size={14} aria-hidden="true" />
      </a>
    </section>
  )
}

export default FollowUpList
