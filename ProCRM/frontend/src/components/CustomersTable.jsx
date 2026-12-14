import { Eye, Pencil, Trash2 } from 'lucide-react'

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

function CustomersTable({ customers, onDelete, onEdit, onView }) {
  if (customers.length === 0) {
    return (
      <div className="leads-empty-state">
        <span className="leads-empty-icon">0</span>
        <h3>No customers found</h3>
        <p>Try adjusting your search or filters to find what you need.</p>
      </div>
    )
  }

  return (
    <div
      aria-label="Customer records table. Scroll horizontally to view all columns."
      className="management-table-scroll"
      role="region"
      tabIndex={0}
    >
      <table className="management-table customer-table">
        <thead>
          <tr>
            <th scope="col">Customer name</th>
            <th scope="col">Email</th>
            <th scope="col">Phone</th>
            <th scope="col">Company</th>
            <th scope="col">Customer type</th>
            <th scope="col">Status</th>
            <th scope="col">Created date</th>
            <th scope="col"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {customers.map((customer, index) => (
            <tr key={customer.id}>
              <td>
                <div className="management-lead-person">
                  <span className={`avatar avatar--${avatarColors[index % avatarColors.length]}`}>
                    {getInitials(customer.name)}
                  </span>
                  <button
                    className="customer-name-button"
                    onClick={() => onView(customer)}
                    type="button"
                  >
                    {customer.name}
                  </button>
                </div>
              </td>
              <td>
                <a className="management-contact-link" href={`mailto:${customer.email}`}>
                  {customer.email}
                </a>
              </td>
              <td>
                <a className="management-contact-link" href={`tel:${customer.phone.replace(/[^\d+]/g, '')}`}>
                  {customer.phone}
                </a>
              </td>
              <td className="management-company">{customer.company}</td>
              <td>
                <span className={`customer-type customer-type--${getStatusClass(customer.customerType)}`}>
                  {customer.customerType}
                </span>
              </td>
              <td>
                <span className={`management-status customer-status customer-status--${getStatusClass(customer.status)}`}>
                  <i />
                  {customer.status}
                </span>
              </td>
              <td className="management-date">{customer.createdDate}</td>
              <td>
                <div className="lead-row-actions">
                  <button
                    aria-label={`View ${customer.name}`}
                    className="lead-action-button"
                    onClick={() => onView(customer)}
                    type="button"
                  >
                    <Eye size={15} aria-hidden="true" />
                  </button>
                  <button
                    aria-label={`Edit ${customer.name}`}
                    className="lead-action-button"
                    onClick={() => onEdit(customer)}
                    type="button"
                  >
                    <Pencil size={15} aria-hidden="true" />
                  </button>
                  <button
                    aria-label={`Delete ${customer.name}`}
                    className="lead-action-button lead-action-button--danger"
                    onClick={() => onDelete(customer)}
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

export default CustomersTable
