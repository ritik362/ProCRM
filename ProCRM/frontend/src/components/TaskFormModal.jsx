import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'

const priorities = ['Low', 'Medium', 'High']
const statuses = ['Pending', 'In Progress', 'Completed']
const assignees = ['Alex Morgan', 'Jordan Lee', 'Sam Rivera', 'Taylor Kim']

function toDateTimeInput(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return localDate.toISOString().slice(0, 16)
}

function getInitialValues(task, selectedType) {
  if (task) {
    const relatedType = task.customerId ? 'customer' : task.leadId ? 'lead' : 'none'
    return {
      title: task.title ?? '',
      description: task.description ?? '',
      priority: task.priority ?? 'Medium',
      status: task.status ?? 'Pending',
      dueDate: toDateTimeInput(task.dueDate),
      assignee: task.assignee ?? '',
      relatedType,
      customerId: task.customerId ?? '',
      leadId: task.leadId ?? '',
    }
  }

  return {
    title: '',
    description: '',
    priority: 'Medium',
    status: 'Pending',
    dueDate: '',
    assignee: '',
    relatedType: selectedType ?? 'none',
    customerId: '',
    leadId: '',
  }
}

function TaskFormModal({
  customers,
  fieldErrors = {},
  isSaving = false,
  leads,
  onClose,
  onSave,
  saveError = '',
  task,
}) {
  const [values, setValues] = useState(() => getInitialValues(task))
  const firstInputRef = useRef(null)
  const isEditing = Boolean(task)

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
    setValues((current) => {
      if (name === 'relatedType') {
        return { ...current, relatedType: value, customerId: '', leadId: '' }
      }
      return { ...current, [name]: value }
    })
  }

  function handleSubmit(event) {
    event.preventDefault()
    if (isSaving) return
    onSave(values)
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
        aria-labelledby="task-modal-title"
        aria-modal="true"
        className="lead-modal task-form-modal"
        role="dialog"
      >
        <div className="lead-modal-header">
          <div>
            <p className="panel-kicker">Team productivity</p>
            <h2 id="task-modal-title">{isEditing ? 'Edit task' : 'Add task'}</h2>
          </div>
          <button
            aria-label="Close task form"
            className="lead-modal-close"
            disabled={isSaving}
            onClick={onClose}
            type="button"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <p className="lead-modal-description">
          {isEditing ? 'Update the task details, ownership, or related record.' : 'Add a task to keep important work moving.'}
        </p>

        <form aria-busy={isSaving} className="lead-form" onSubmit={handleSubmit}>
          {saveError && (
            <div aria-live="assertive" className="lead-form-error" role="alert">
              {saveError}
            </div>
          )}
          <div className="lead-form-grid">
            <label className="lead-form-field lead-form-field--full">
              <span>Task Title <i>*</i></span>
              <input
                autoComplete="off"
                disabled={isSaving}
                maxLength={150}
                name="title"
                onChange={updateField}
                placeholder="e.g. Prepare account review"
                ref={firstInputRef}
                required
                value={values.title}
              />
              {fieldError('title')}
            </label>
            <label className="lead-form-field lead-form-field--full">
              <span>Description</span>
              <textarea
                disabled={isSaving}
                maxLength={1000}
                name="description"
                onChange={updateField}
                placeholder="Add details or next steps..."
                rows="3"
                value={values.description}
              />
              {fieldError('description')}
            </label>
            <label className="lead-form-field">
              <span>Priority</span>
              <select disabled={isSaving} name="priority" onChange={updateField} value={values.priority}>
                {priorities.map((priority) => <option key={priority} value={priority}>{priority}</option>)}
              </select>
              {fieldError('priority')}
            </label>
            <label className="lead-form-field">
              <span>Status</span>
              <select disabled={isSaving} name="status" onChange={updateField} value={values.status}>
                {statuses.map((status) => <option key={status} value={status}>{status}</option>)}
              </select>
              {fieldError('status')}
            </label>
            <label className="lead-form-field">
              <span>Due Date</span>
              <input
                disabled={isSaving}
                name="dueDate"
                onChange={updateField}
                type="datetime-local"
                value={values.dueDate}
              />
              {fieldError('dueDate')}
            </label>
            <label className="lead-form-field">
              <span>Assignee</span>
              <select disabled={isSaving} name="assignee" onChange={updateField} value={values.assignee}>
                <option value="">Unassigned</option>
                {assignees.map((assignee) => <option key={assignee} value={assignee}>{assignee}</option>)}
              </select>
              {fieldError('assignee')}
            </label>
            <label className="lead-form-field">
              <span>Related To</span>
              <select disabled={isSaving} name="relatedType" onChange={updateField} value={values.relatedType}>
                <option value="none">None</option>
                <option value="customer">Customer</option>
                <option value="lead">Lead</option>
              </select>
            </label>
            {values.relatedType === 'customer' && (
              <label className="lead-form-field">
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
            )}
            {values.relatedType === 'lead' && (
              <label className="lead-form-field">
                <span>Lead <i>*</i></span>
                <select
                  disabled={isSaving}
                  name="leadId"
                  onChange={updateField}
                  required
                  value={values.leadId}
                >
                  <option value="" disabled>Select a lead</option>
                  {leads.map((lead) => (
                    <option key={lead.id} value={lead.id}>
                      {lead.name} · {lead.company}
                    </option>
                  ))}
                </select>
                {fieldError('leadId')}
              </label>
            )}
          </div>
          <div className="lead-modal-footer">
            <span className="required-note"><i>*</i> Required fields</span>
            <div className="lead-modal-actions">
              <button className="button button--secondary" disabled={isSaving} onClick={onClose} type="button">
                Cancel
              </button>
              <button className="button button--primary" disabled={isSaving} type="submit">
                {isSaving ? 'Saving...' : isEditing ? 'Save changes' : 'Create task'}
              </button>
            </div>
          </div>
        </form>
      </section>
    </div>
  )
}

export default TaskFormModal
