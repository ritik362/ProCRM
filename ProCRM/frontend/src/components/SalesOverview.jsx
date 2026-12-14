import { ArrowUpRight, MoreHorizontal } from 'lucide-react'
import { salesSeries } from '../utils/dashboardData.js'

function getPath(key) {
  return salesSeries
    .map((point, index) => {
      const x = 36 + index * 60
      const y = 194 - (point[key] / 100) * 156
      return `${index === 0 ? 'M' : 'L'} ${x} ${y}`
    })
    .join(' ')
}

function SalesOverview() {
  const revenuePath = getPath('revenue')
  const targetPath = getPath('target')

  return (
    <section className="panel sales-panel">
      <div className="panel-heading sales-heading">
        <div>
          <p className="panel-kicker">Performance</p>
          <h2 className="panel-title">Sales overview</h2>
        </div>
        <button aria-label="More sales overview options" className="more-button" type="button">
          <MoreHorizontal size={19} aria-hidden="true" />
        </button>
      </div>

      <div className="sales-summary">
        <strong>$84,254</strong>
        <span className="sales-period">Revenue this year</span>
        <span className="sales-growth">
          <ArrowUpRight size={14} aria-hidden="true" />
          14.6%
        </span>
      </div>

      <div className="chart-legend">
        <span><i className="legend-dot legend-dot--blue" /> Revenue</span>
        <span><i className="legend-dot legend-dot--gray" /> Target</span>
      </div>

      <div className="sales-chart">
        <svg
          aria-label="Monthly revenue compared with target from January to December"
          className="sales-chart-svg"
          role="img"
          viewBox="0 0 720 240"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="revenue-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#4677f5" stopOpacity=".18" />
              <stop offset="100%" stopColor="#4677f5" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[38, 77, 116, 155, 194].map((y) => (
            <line className="chart-grid-line" key={y} x1="36" x2="696" y1={y} y2={y} />
          ))}
          {[100, 75, 50, 25, 0].map((value, index) => (
            <text className="chart-axis-label" key={value} x="0" y={42 + index * 39}>
              {value === 0 ? '$0' : `$${value}k`}
            </text>
          ))}
          <path
            d={`${revenuePath} L 696 194 L 36 194 Z`}
            fill="url(#revenue-fill)"
          />
          <path className="chart-target-line" d={targetPath} />
          <path className="chart-revenue-line" d={revenuePath} />
          {salesSeries.map((point, index) => (
            <text
              className="chart-month-label"
              key={point.month}
              textAnchor="middle"
              x={36 + index * 60}
              y="224"
            >
              {point.month}
            </text>
          ))}
        </svg>
      </div>
    </section>
  )
}

export default SalesOverview
