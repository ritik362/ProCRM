import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { customerStatuses, customerTypes } from '../utils/customerData.js'

const emptyCustomer = {
  name: '',
  email: '',
  phone: '',
  company: '',
  address: '',
  customerType: customerTypes[1],
  status: customerStatuses[0],
  notes: '',
}

function CustomerFormModal({ customer, isSaving = false, onClose, onSave, saveError = '' }) {
  const [values, setValues] = useState(() => customer ? { ...customer } : { ...emptyCustomer })
  const firstInputRef = useRef(null)
  const isEditing = Boolean(customer)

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
        aria-labelledby="customer-modal-title"
        aria-modal="true"
        className="lead-modal customer-form-modal"
        role="dialog"
      >
        <div className="lead-modal-header">
          <div>
            <p className="panel-kicker">{isEditing ? 'Keep your account current' : 'Build a lasting relationship'}</p>
            <h2 id="customer-modal-title">{isEditing ? 'Edit customer' : 'Add customer'}</h2>
          </div>
          <button
            aria-label="Close customer form"
            className="lead-modal-close"
            disabled={isSaving}
            onClick={onClose}
            type="button"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <p className="lead-modal-description">
          {isEditing ? 'Update the customer profile and account details.' : 'Add contact and account details for this customer.'}
        </p>

        <form aria-busy={isSaving} className="lead-form" onSubmit={handleSubmit}>
          {saveError && (
            <div aria-live="assertive" className="lead-form-error" role="alert">
              {saveError}
            </div>
          )}
          <div className="lead-form-grid">
            <label className="lead-form-field">
              <span>Full name <i>*</i></span>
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
              <span>Customer type <i>*</i></span>
              <select name="customerType" onChange={updateField} required value={values.customerType}>
                {customerTypes.map((type) => <option key={type} value={type}>{type}</option>)}
              </select>
            </label>
            <label className="lead-form-field">
              <span>Status <i>*</i></span>
              <select name="status" onChange={updateField} required value={values.status}>
                {customerStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
              </select>
            </label>
            <label className="lead-form-field lead-form-field--full">
              <span>Address <i>*</i></span>
              <input
                autoComplete="street-address"
                maxLength={240}
                name="address"
                onChange={updateField}
                placeholder="Street, city, state, and postal code"
                required
                value={values.address}
              />
            </label>
            <label className="lead-form-field lead-form-field--full">
              <span>Notes</span>
              <textarea
                maxLength={1000}
                name="notes"
                onChange={updateField}
                placeholder="Add account context, preferences, or next steps..."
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
                {isSaving ? 'Saving...' : isEditing ? 'Save changes' : 'Create customer'}
              </button>
            </div>
          </div>
        </form>
      </section>
    </div>
  )
}

export default CustomerFormModal
