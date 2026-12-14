import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { leadSources, leadStatuses, salesReps } from '../utils/leadData.js'

const emptyLead = {
  name: '',
  email: '',
  phone: '',
  company: '',
  source: leadSources[0],
  status: leadStatuses[0],
  assignedTo: salesReps[0],
  notes: '',
}

function LeadFormModal({ isSaving = false, lead, onClose, onSave, saveError = '' }) {
  const [values, setValues] = useState(() => (lead ? { ...lead } : { ...emptyLead }))
  const firstInputRef = useRef(null)
  const isEditing = Boolean(lead)

  useEffect(() => {
    firstInputRef.current?.focus()

    function handleKeyDown(event) {
      if (event.key === 'Escape' && !isSaving) {
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isSaving, onClose])

  function updateField(event) {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
  }

  function handleSubmit(event) {
    event.preventDefault()
    if (isSaving) return
    onSave(values)
  }

  return (
    <div
      className="lead-modal-backdrop"
      onMouseDown={(event) => {
        if (!isSaving && event.target === event.currentTarget) onClose()
      }}
    >
      <section
        aria-labelledby="lead-modal-title"
        aria-modal="true"
        className="lead-modal"
        role="dialog"
      >
        <div className="lead-modal-header">
          <div>
            <p className="panel-kicker">{isEditing ? 'Update your pipeline' : 'Grow your pipeline'}</p>
            <h2 id="lead-modal-title">{isEditing ? 'Edit lead' : 'Add new lead'}</h2>
          </div>
          <button
            aria-label="Close lead form"
            className="lead-modal-close"
            disabled={isSaving}
            onClick={onClose}
            type="button"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <p className="lead-modal-description">
          {isEditing ? 'Update the lead details below.' : 'Add contact and qualification details for this lead.'}
        </p>

        <form aria-busy={isSaving} className="lead-form" onSubmit={handleSubmit}>
          {saveError && (
            <div aria-live="assertive" className="lead-form-error" role="alert">
              {saveError}
            </div>
          )}
          <div className="lead-form-grid">
            <label className="lead-form-field">
              <span>Name <i>*</i></span>
              <input
                autoComplete="name"
                maxLength={100}
                name="name"
                onChange={updateField}
                placeholder="e.g. Jamie Parker"
                ref={firstInputRef}
                required
                value={values.name}
              />
            </label>
            <label className="lead-form-field">
              <span>Email <i>*</i></span>
              <input
                autoComplete="email"
                maxLength={160}
                name="email"
                onChange={updateField}
                placeholder="jamie@company.com"
                required
                type="email"
                value={values.email}
              />
            </label>
            <label className="lead-form-field">
              <span>Phone <i>*</i></span>
              <input
                autoComplete="tel"
                maxLength={40}
                name="phone"
                onChange={updateField}
                placeholder="+1 (555) 000-0000"
                required
                type="tel"
                value={values.phone}
              />
            </label>
            <label className="lead-form-field">
              <span>Company <i>*</i></span>
              <input
                autoComplete="organization"
                maxLength={120}
                name="company"
                onChange={updateField}
                placeholder="Company name"
                required
                value={values.company}
              />
            </label>
            <label className="lead-form-field">
              <span>Source <i>*</i></span>
              <select name="source" onChange={updateField} required value={values.source}>
                {leadSources.map((source) => <option key={source}>{source}</option>)}
              </select>
            </label>
            <label className="lead-form-field">
              <span>Status <i>*</i></span>
              <select name="status" onChange={updateField} required value={values.status}>
                {leadStatuses.map((status) => <option key={status}>{status}</option>)}
              </select>
            </label>
            <label className="lead-form-field lead-form-field--full">
              <span>Assigned to <i>*</i></span>
              <select name="assignedTo" onChange={updateField} required value={values.assignedTo}>
                {salesReps.map((salesRep) => <option key={salesRep}>{salesRep}</option>)}
              </select>
            </label>
            <label className="lead-form-field lead-form-field--full">
              <span>Notes</span>
              <textarea
                maxLength={1000}
                name="notes"
                onChange={updateField}
                placeholder="Add context, needs, or next steps..."
                rows="3"
                value={values.notes}
              />
            </label>
          </div>
          <div className="lead-modal-footer">
            <span className="required-note"><i>*</i> Required fields</span>
            <div className="lead-modal-actions">
              <button className="button button--secondary" disabled={isSaving} onClick={onClose} type="button">
                Cancel
              </button>
              <button className="button button--primary" disabled={isSaving} type="submit">
                {isSaving ? 'Saving…' : isEditing ? 'Save changes' : 'Create lead'}
              </button>
            </div>
          </div>
        </form>
      </section>
    </div>
  )
}

export default LeadFormModal
