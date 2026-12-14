import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'

const emptyContact = {
  customerId: '',
  name: '',
  email: '',
  phone: '',
  jobTitle: '',
  department: '',
  notes: '',
}

function ContactFormModal({
  contact,
  customers,
  fieldErrors = {},
  isSaving = false,
  onClose,
  onSave,
  saveError = '',
  selectedCustomerId,
}) {
  const [values, setValues] = useState(() => contact
    ? { ...emptyContact, ...contact, customerId: contact.customerId }
    : { ...emptyContact, customerId: selectedCustomerId })
  const firstInputRef = useRef(null)
  const isEditing = Boolean(contact)

  useEffect(() => {
    firstInputRef.current?.focus()

    function handleKeyDown(event) {
      if (event.key === 'Escape' && !isSaving) onClose()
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
    if (!isSaving) onSave(values)
  }

  function fieldError(field) {
    return fieldErrors[field] ? (
      <span className="contact-field-error" role="alert">{fieldErrors[field]}</span>
    ) : null
  }

  return (
    <div
      className="lead-modal-backdrop"
      onMouseDown={(event) => {
        if (!isSaving && event.target === event.currentTarget) onClose()
      }}
    >
      <section
        aria-labelledby="contact-modal-title"
        aria-modal="true"
        className="lead-modal contact-form-modal"
        role="dialog"
      >
        <div className="lead-modal-header">
          <div>
            <p className="panel-kicker">Customer relationships</p>
            <h2 id="contact-modal-title">{isEditing ? 'Edit contact' : 'Add contact'}</h2>
          </div>
          <button
            aria-label="Close contact form"
            className="lead-modal-close"
            disabled={isSaving}
            onClick={onClose}
            type="button"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <p className="lead-modal-description">
          {isEditing ? 'Update this contact and their customer association.' : 'Add a person to an existing customer account.'}
        </p>

        <form aria-busy={isSaving} className="lead-form" onSubmit={handleSubmit}>
          {saveError && (
            <div aria-live="assertive" className="lead-form-error" role="alert">
              {saveError}
            </div>
          )}
          <div className="lead-form-grid">
            <label className="lead-form-field lead-form-field--full">
              <span>Customer <i>*</i></span>
              <select
                disabled={isSaving}
                name="customerId"
                onChange={updateField}
                required
                value={values.customerId}
              >
                <option value="" disabled>Select a customer</option>
                {customers.map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.name} · {customer.company}
                  </option>
                ))}
              </select>
              {fieldError('customerId')}
            </label>
            <label className="lead-form-field">
              <span>Name <i>*</i></span>
              <input
                autoComplete="name"
                disabled={isSaving}
                maxLength={100}
                name="name"
                onChange={updateField}
                placeholder="e.g. Jamie Parker"
                ref={firstInputRef}
                required
                value={values.name}
              />
              {fieldError('name')}
            </label>
            <label className="lead-form-field">
              <span>Email</span>
              <input
                autoComplete="email"
                disabled={isSaving}
                maxLength={160}
                name="email"
                onChange={updateField}
                placeholder="jamie@company.com"
                type="email"
                value={values.email ?? ''}
              />
              {fieldError('email')}
            </label>
            <label className="lead-form-field">
              <span>Phone</span>
              <input
                autoComplete="tel"
                disabled={isSaving}
                maxLength={40}
                name="phone"
                onChange={updateField}
                placeholder="+1 (555) 000-0000"
                type="tel"
                value={values.phone ?? ''}
              />
              {fieldError('phone')}
            </label>
            <label className="lead-form-field">
              <span>Job Title</span>
              <input
                disabled={isSaving}
                maxLength={100}
                name="jobTitle"
                onChange={updateField}
                placeholder="e.g. Account Manager"
                value={values.jobTitle ?? ''}
              />
              {fieldError('jobTitle')}
            </label>
            <label className="lead-form-field">
              <span>Department</span>
              <input
                disabled={isSaving}
                maxLength={100}
                name="department"
                onChange={updateField}
                placeholder="e.g. Sales"
                value={values.department ?? ''}
              />
              {fieldError('department')}
            </label>
            <label className="lead-form-field lead-form-field--full">
              <span>Notes</span>
              <textarea
                disabled={isSaving}
                maxLength={1000}
                name="notes"
                onChange={updateField}
                placeholder="Add useful context about this contact..."
                rows="3"
                value={values.notes ?? ''}
              />
              {fieldError('notes')}
            </label>
          </div>
          <div className="lead-modal-footer">
            <span className="required-note"><i>*</i> Required fields</span>
            <div className="lead-modal-actions">
              <button className="button button--secondary" disabled={isSaving} onClick={onClose} type="button">
                Cancel
              </button>
              <button className="button button--primary" disabled={isSaving} type="submit">
                {isSaving ? 'Saving...' : isEditing ? 'Save changes' : 'Create contact'}
              </button>
            </div>
          </div>
        </form>
      </section>
    </div>
  )
}

export default ContactFormModal
