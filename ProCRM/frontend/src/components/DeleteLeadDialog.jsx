import { AlertTriangle } from 'lucide-react'

function DeleteLeadDialog({ error = '', isDeleting = false, lead, onCancel, onConfirm }) {
  return (
    <div
      className="lead-modal-backdrop"
      onMouseDown={(event) => {
        if (!isDeleting && event.target === event.currentTarget) onCancel()
      }}
    >
      <section
        aria-labelledby="delete-lead-title"
        aria-modal="true"
        className="delete-lead-dialog"
        role="alertdialog"
      >
        <span className="delete-warning-icon">
          <AlertTriangle size={21} aria-hidden="true" />
        </span>
        <h2 id="delete-lead-title">Delete this lead?</h2>
        <p>
          <strong>{lead.name}</strong> will be removed from your leads. This action cannot be undone.
        </p>
        {error && (
          <div aria-live="assertive" className="lead-delete-error" role="alert">
            {error}
          </div>
        )}
        <div className="lead-modal-actions">
          <button className="button button--secondary" disabled={isDeleting} onClick={onCancel} type="button">
            Keep lead
          </button>
          <button className="button button--danger" disabled={isDeleting} onClick={onConfirm} type="button">
            {isDeleting ? 'Deleting…' : 'Delete lead'}
          </button>
        </div>
      </section>
    </div>
  )
}

export default DeleteLeadDialog
