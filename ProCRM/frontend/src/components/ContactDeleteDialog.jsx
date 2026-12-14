import { AlertTriangle } from 'lucide-react'

function ContactDeleteDialog({ contact, error = '', isDeleting = false, onCancel, onConfirm }) {
  return (
    <div
      className="lead-modal-backdrop"
      onMouseDown={(event) => {
        if (!isDeleting && event.target === event.currentTarget) onCancel()
      }}
    >
      <section
        aria-labelledby="delete-contact-title"
        aria-modal="true"
        className="delete-lead-dialog"
        role="alertdialog"
      >
        <span className="delete-warning-icon">
          <AlertTriangle size={21} aria-hidden="true" />
        </span>
        <h2 id="delete-contact-title">Delete this contact?</h2>
        <p>
          <strong>{contact.name}</strong> will be removed from this customer&apos;s contacts. This action cannot be undone.
        </p>
        {error && (
          <div aria-live="assertive" className="lead-delete-error" role="alert">
            {error}
          </div>
        )}
        <div className="lead-modal-actions">
          <button className="button button--secondary" disabled={isDeleting} onClick={onCancel} type="button">
            Keep contact
          </button>
          <button className="button button--danger" disabled={isDeleting} onClick={onConfirm} type="button">
            {isDeleting ? 'Deleting...' : 'Delete contact'}
          </button>
        </div>
      </section>
    </div>
  )
}

export default ContactDeleteDialog
