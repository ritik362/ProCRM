import { useEffect, useRef } from 'react'
import { Building2, CalendarDays, Mail, MapPin, Phone, X } from 'lucide-react'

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

function CustomerDetailsModal({ customer, onClose, onEdit }) {
  const closeButtonRef = useRef(null)

  useEffect(() => {
    closeButtonRef.current?.focus()

    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  return (
    <div
      className="lead-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        aria-labelledby="customer-details-title"
        aria-modal="true"
        className="customer-details-dialog"
        role="dialog"
      >
        <div className="customer-details-header">
          <div>
            <p className="panel-kicker">Customer profile</p>
            <h2 id="customer-details-title">Account details</h2>
          </div>
          <button
            aria-label="Close customer profile"
            className="lead-modal-close"
            onClick={onClose}
            ref={closeButtonRef}
            type="button"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="customer-profile-summary">
          <span className="avatar avatar--blue customer-profile-avatar">{getInitials(customer.name)}</span>
          <div className="customer-profile-copy">
            <h3>{customer.name}</h3>
            <p>{customer.company}</p>
          </div>
          <span className={`management-status customer-status customer-status--${getStatusClass(customer.status)}`}>
            <i />
            {customer.status}
          </span>
          <button className="button button--secondary customer-profile-edit" onClick={() => onEdit(customer)} type="button">
            Edit profile
          </button>
        </div>

        <div className="customer-details-grid">
          <section aria-labelledby="customer-information-heading" className="customer-detail-card">
            <h3 id="customer-information-heading">Customer information</h3>
            <dl className="customer-detail-list">
              <div>
                <dt><Mail size={14} aria-hidden="true" /> Email</dt>
                <dd><a href={`mailto:${customer.email}`}>{customer.email}</a></dd>
              </div>
              <div>
                <dt><Phone size={14} aria-hidden="true" /> Phone</dt>
                <dd><a href={`tel:${customer.phone.replace(/[^\d+]/g, '')}`}>{customer.phone}</a></dd>
              </div>
              <div>
                <dt><Building2 size={14} aria-hidden="true" /> Company</dt>
                <dd>{customer.company}</dd>
              </div>
              <div>
                <dt><MapPin size={14} aria-hidden="true" /> Address</dt>
                <dd>{customer.address}</dd>
              </div>
              <div>
                <dt>Customer type</dt>
                <dd>{customer.customerType}</dd>
              </div>
              <div>
                <dt><CalendarDays size={14} aria-hidden="true" /> Customer since</dt>
                <dd>{customer.createdDate}</dd>
              </div>
            </dl>
            {customer.notes && (
              <div className="customer-notes">
                <h4>Notes</h4>
                <p>{customer.notes}</p>
              </div>
            )}
          </section>

          <section aria-labelledby="customer-activity-heading" className="customer-activity-card">
            <div className="customer-activity-heading">
              <div>
                <p className="panel-kicker">Relationship history</p>
                <h3 id="customer-activity-heading">Recent activity</h3>
              </div>
              <span>{customer.activity.length} events</span>
            </div>
            {customer.activity.length > 0 ? (
              <ol className="customer-activity-list">
                {customer.activity.map((activity) => (
                  <li key={activity.id}>
                    <span aria-hidden="true" className="customer-activity-dot" />
                    <time>{activity.date}</time>
                    <h4>{activity.title}</h4>
                    <p>{activity.description}</p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="customer-activity-empty">Activity will appear here as your team works with this customer.</p>
            )}
          </section>
        </div>
      </section>
    </div>
  )
}

export default CustomerDetailsModal
