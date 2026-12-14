import { ArrowRight, MoreHorizontal } from 'lucide-react'
import { recentLeads } from '../utils/dashboardData.js'

function RecentLeadsTable({ searchQuery = '', showAllLink = true }) {
  const normalizedQuery = searchQuery.trim().toLowerCase()
  const visibleLeads = recentLeads.filter((lead) =>
    [
      lead.name,
      lead.company,
      lead.email,
      lead.status,
      lead.assignee,
      lead.date,
    ].some((value) => value.toLowerCase().includes(normalizedQuery)),
  )

  return (
    <section className="panel leads-panel">
      <div className="panel-heading leads-heading">
        <div>
          <p className="panel-kicker">Your pipeline</p>
          <h2 className="panel-title">Recent leads <span className="panel-count">{visibleLeads.length}</span></h2>
        </div>
        {showAllLink ? (
          <a className="panel-action" href="#leads">
            View all <ArrowRight size={15} aria-hidden="true" />
          </a>
        ) : (
          <span className="table-caption">Latest activity</span>
        )}
      </div>
      <div className="leads-table-wrap">
        <table className="leads-table">
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th className="column-company" scope="col">Company</th>
              <th className="column-email" scope="col">Email</th>
              <th scope="col">Status</th>
              <th className="column-assignee" scope="col">Assigned to</th>
              <th className="column-date" scope="col">Date</th>
              <th className="column-more" scope="col"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {visibleLeads.map((lead) => (
              <tr key={lead.email}>
                <td>
                  <div className="table-person">
                    <span className={`avatar avatar--${lead.color}`}>{lead.initials}</span>
                    <span className="table-person-name">{lead.name}</span>
                  </div>
                </td>
                <td className="column-company">{lead.company}</td>
                <td className="column-email">{lead.email}</td>
                <td>
                  <span className={`status-pill status-pill--${lead.status.toLowerCase().replace(' ', '-')}`}>
                    <i />
                    {lead.status}
                  </span>
                </td>
                <td className="column-assignee">
                  <span className="assignee">
                    <span className="avatar avatar--mini">{lead.assigneeInitials}</span>
                    {lead.assignee}
                  </span>
                </td>
                <td className="column-date">{lead.date}</td>
                <td className="column-more">
                  <button
                    aria-label={`More actions for ${lead.name}`}
                    className="row-more-button"
                    type="button"
                  >
                    <MoreHorizontal size={17} aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
            {visibleLeads.length === 0 && (
              <tr>
                <td className="empty-table" colSpan="7">
                  No leads match “{searchQuery}”.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export default RecentLeadsTable
