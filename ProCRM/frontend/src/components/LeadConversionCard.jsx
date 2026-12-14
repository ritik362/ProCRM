import { ArrowUpRight, Funnel, MoreHorizontal } from 'lucide-react'
import { leadStages } from '../utils/dashboardData.js'

function LeadConversionCard() {
  return (
    <section className="panel conversion-panel">
      <div className="panel-heading">
        <div>
          <p className="panel-kicker">Pipeline health</p>
          <h2 className="panel-title">Lead conversion</h2>
        </div>
        <button aria-label="More lead conversion options" className="more-button" type="button">
          <MoreHorizontal size={19} aria-hidden="true" />
        </button>
      </div>

      <div className="conversion-total">
        <span className="conversion-total-icon"><Funnel size={17} aria-hidden="true" /></span>
        <span className="conversion-total-copy">
          <strong>2,847</strong>
          <small>Total prospects</small>
        </span>
        <span className="conversion-rate">
          <ArrowUpRight size={13} aria-hidden="true" />
          7.7%
        </span>
      </div>

      <div className="conversion-stages">
        {leadStages.map((stage) => (
          <div className="conversion-stage" key={stage.label}>
            <div className="conversion-stage-copy">
              <span>{stage.label}</span>
              <strong>{stage.count}</strong>
            </div>
            <div
              aria-label={`${stage.width}% of total leads`}
              className="conversion-track"
              role="img"
            >
              <span
                className={`conversion-fill conversion-fill--${stage.tone}`}
                style={{ width: `${stage.width}%` }}
              />
            </div>
          </div>
        ))}
      </div>
      <div className="conversion-footer">
        <span>Lead-to-customer rate</span>
        <strong>7.7%</strong>
      </div>
    </section>
  )
}

export default LeadConversionCard
