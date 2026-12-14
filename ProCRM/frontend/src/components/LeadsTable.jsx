import { Pencil, Trash2 } from 'lucide-react'

const avatarColors = ['blue', 'purple', 'green', 'amber', 'rose', 'cyan']

function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

function getStatusClass(status) {
  return status.toLowerCase().replace(/\s+/g, '-')
}

function LeadsTable({ leads, onDelete, onEdit }) {
  if (leads.length === 0) {
    return (
      <div className="leads-empty-state">
        <span className="leads-empty-icon">0</span>
        <h3>No leads found</h3>
        <p>Try adjusting your search or filters to find what you need.</p>
      </div>
    )
  }

  return (
    <div
      aria-label="Lead records table. Scroll horizontally to view all columns."
      className="management-table-scroll"
      role="region"
      tabIndex={0}
    >
      <table className="management-table">
        <thead>
          <tr>
            <th scope="col">Lead name</th>
            <th scope="col">Email</th>
            <th scope="col">Phone</th>
            <th scope="col">Company</th>
            <th scope="col">Lead source</th>
            <th scope="col">Status</th>
            <th scope="col">Assigned to</th>
            <th scope="col">Created date</th>
            <th scope="col"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {leads.map((lead, index) => (
            <tr key={lead.id}>
              <td>
                <div className="management-lead-person">
                  <span className={`avatar avatar--${avatarColors[index % avatarColors.length]}`}>
                    {getInitials(lead.name)}
                  </span>
                  <strong>{lead.name}</strong>
                </div>
              </td>
              <td>
                <a className="management-contact-link" href={`mailto:${lead.email}`}>
                  {lead.email}
                </a>
              </td>
              <td>
                <a className="management-contact-link" href={`tel:${lead.phone.replace(/[^\d+]/g, '')}`}>
                  {lead.phone}
                </a>
              </td>
              <td className="management-company">{lead.company}</td>
              <td>{lead.source}</td>
              <td>
                <span className={`management-status management-status--${getStatusClass(lead.status)}`}>
                  <i />
                  {lead.status}
                </span>
              </td>
              <td>
                <span className="management-assignee">
                  <span className="avatar avatar--mini">{getInitials(lead.assignedTo)}</span>
                  {lead.assignedTo}
                </span>
              </td>
              <td className="management-date">{lead.createdDate}</td>
              <td>
                <div className="lead-row-actions">
                  <button
                    aria-label={`Edit ${lead.name}`}
                    className="lead-action-button"
                    onClick={() => onEdit(lead)}
                    type="button"
                  >
                    <Pencil size={15} aria-hidden="true" />
                  </button>
                  <button
                    aria-label={`Delete ${lead.name}`}
                    className="lead-action-button lead-action-button--danger"
                    onClick={() => onDelete(lead)}
                    type="button"
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default LeadsTable
