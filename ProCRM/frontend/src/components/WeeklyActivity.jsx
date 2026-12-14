import { MoreHorizontal } from 'lucide-react'
import { weeklyActivity } from '../utils/dashboardData.js'

function WeeklyActivity() {
  return (
    <section className="panel activity-panel">
      <div className="panel-heading">
        <div>
          <p className="panel-kicker">Team productivity</p>
          <h2 className="panel-title">Weekly activity</h2>
        </div>
        <button aria-label="More weekly activity options" className="more-button" type="button">
          <MoreHorizontal size={19} aria-hidden="true" />
        </button>
      </div>
      <div className="activity-legend">
        <span><i className="legend-dot legend-dot--blue" /> Calls</span>
        <span><i className="legend-dot legend-dot--violet" /> Meetings</span>
      </div>
      <div className="activity-chart" role="img" aria-label="Calls and meetings by day this week">
        {weeklyActivity.map((item) => (
          <div className="activity-day" key={item.day}>
            <div className="activity-bars">
              <span className="activity-bar activity-bar--calls" style={{ height: `${item.calls}%` }} />
              <span className="activity-bar activity-bar--meetings" style={{ height: `${item.meetings}%` }} />
            </div>
            <span className="activity-day-label">{item.day}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

export default WeeklyActivity
