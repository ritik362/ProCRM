import { useEffect, useMemo, useState } from 'react'
import { Check, ChevronDown, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import ContactDeleteDialog from '../components/ContactDeleteDialog.jsx'
import ContactFormModal from '../components/ContactFormModal.jsx'

const API_BASE_URL = 'http://localhost:5000/api'

function normalizeRecord(record) {
  const { _id, ...fields } = record
  return { ...fields, id: record.id ?? _id }
}

function ContactsPage() {
  const [customers, setCustomers] = useState([])
  const [selectedCustomerId, setSelectedCustomerId] = useState('')
  const [contacts, setContacts] = useState([])
  const [isLoadingCustomers, setIsLoadingCustomers] = useState(true)
  const [customersError, setCustomersError] = useState('')
  const [customersAttempt, setCustomersAttempt] = useState(0)
  const [isLoadingContacts, setIsLoadingContacts] = useState(false)
  const [contactsError, setContactsError] = useState('')
  const [contactsAttempt, setContactsAttempt] = useState(0)
  const [searchQuery, setSearchQuery] = useState('')
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [contactToEdit, setContactToEdit] = useState(null)
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [contactToDelete, setContactToDelete] = useState(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadCustomers() {
      setIsLoadingCustomers(true)
      setCustomersError('')

      try {
        const response = await fetch(`${API_BASE_URL}/customers`, { signal: controller.signal })
        const responseBody = await response.json().catch(() => null)

        if (!response.ok) {
          throw new Error(responseBody?.message || 'Unable to load customers.')
        }
        if (!Array.isArray(responseBody)) {
          throw new Error('The server returned an unexpected customers response.')
        }

        const loadedCustomers = responseBody.map(normalizeRecord)
        setCustomers(loadedCustomers)
        setSelectedCustomerId((currentId) =>
          loadedCustomers.some((customer) => customer.id === currentId)
            ? currentId
            : loadedCustomers[0]?.id ?? '',
        )
      } catch (error) {
        if (error.name !== 'AbortError') {
          setCustomersError(error.message || 'Unable to load customers.')
        }
      } finally {
        if (!controller.signal.aborted) setIsLoadingCustomers(false)
      }
    }

    loadCustomers()
    return () => controller.abort()
  }, [customersAttempt])

  useEffect(() => {
    if (!selectedCustomerId) return undefined

    const controller = new AbortController()

    async function loadContacts() {
      setIsLoadingContacts(true)
      setContactsError('')

      try {
        const response = await fetch(
          `${API_BASE_URL}/customers/${encodeURIComponent(selectedCustomerId)}/contacts`,
          { signal: controller.signal },
        )
        const responseBody = await response.json().catch(() => null)

        if (!response.ok) {
          throw new Error(responseBody?.message || 'Unable to load contacts.')
        }
        if (!Array.isArray(responseBody)) {
          throw new Error('The server returned an unexpected contacts response.')
        }

        setContacts(responseBody.map(normalizeRecord))
      } catch (error) {
        if (error.name !== 'AbortError') {
          setContactsError(error.message || 'Unable to load contacts.')
        }
      } finally {
        if (!controller.signal.aborted) setIsLoadingContacts(false)
      }
    }

    loadContacts()
    return () => controller.abort()
  }, [selectedCustomerId, contactsAttempt])

  const visibleContacts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    if (!query) return contacts

    return contacts.filter((contact) =>
      [contact.name, contact.email, contact.phone, contact.jobTitle, contact.department]
        .some((value) => (value ?? '').toLowerCase().includes(query)),
    )
  }, [contacts, searchQuery])

  const selectedCustomer = customers.find((customer) => customer.id === selectedCustomerId)

  function openCreateForm() {
    setContactToEdit(null)
    setSaveError('')
    setFieldErrors({})
    setIsFormOpen(true)
  }

  function openEditForm(contact) {
    setContactToEdit(contact)
    setSaveError('')
    setFieldErrors({})
    setIsFormOpen(true)
  }

  function closeForm() {
    if (isSaving) return
    setIsFormOpen(false)
    setContactToEdit(null)
    setSaveError('')
    setFieldErrors({})
  }

  async function saveContact(values) {
    const isEditing = Boolean(contactToEdit)
    setIsSaving(true)
    setSaveError('')
    setFieldErrors({})

    try {
      const endpoint = isEditing
        ? `${API_BASE_URL}/contacts/${encodeURIComponent(contactToEdit.id)}`
        : `${API_BASE_URL}/customers/${encodeURIComponent(values.customerId)}/contacts`
      const response = await fetch(endpoint, {
        method: isEditing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId: values.customerId,
          name: values.name,
          email: (values.email ?? '').trim() || undefined,
          phone: values.phone,
          jobTitle: values.jobTitle,
          department: values.department,
          notes: values.notes,
        }),
      })
      const responseBody = await response.json().catch(() => null)

      if (!response.ok) {
        if (responseBody?.errors && typeof responseBody.errors === 'object') {
          setFieldErrors(responseBody.errors)
        }
        throw new Error(responseBody?.message || 'Unable to save this contact. Please try again.')
      }

      if (!responseBody || typeof responseBody !== 'object' || Array.isArray(responseBody)) {
        throw new Error('The server returned an unexpected response while saving the contact.')
      }

      const savedContact = normalizeRecord(responseBody)
      if (!savedContact.id) {
        throw new Error('The server did not return the saved contact identifier.')
      }

      setSelectedCustomerId(savedContact.customerId)
      setContacts([])
      setContactsAttempt((attempt) => attempt + 1)
      setNotice(`${savedContact.name} was ${isEditing ? 'updated' : 'added'} successfully.`)
      setIsFormOpen(false)
      setContactToEdit(null)
    } catch (error) {
      setSaveError(error.message || 'Unable to save this contact. Please try again.')
    } finally {
      setIsSaving(false)
    }
  }

  function openDeleteDialog(contact) {
    setContactToDelete(contact)
    setDeleteError('')
  }

  async function confirmDelete() {
    if (!contactToDelete) return

    setIsDeleting(true)
    setDeleteError('')

    try {
      const response = await fetch(
        `${API_BASE_URL}/contacts/${encodeURIComponent(contactToDelete.id)}`,
        { method: 'DELETE' },
      )
      const responseBody = await response.json().catch(() => null)

      if (!response.ok) {
        throw new Error(responseBody?.message || 'Unable to delete this contact. Please try again.')
      }
      if (responseBody?.status !== 'success') {
        throw new Error('The server did not confirm the contact deletion.')
      }

      setContacts((currentContacts) => currentContacts.filter(
        (contact) => contact.id !== contactToDelete.id,
      ))
      setNotice(`${contactToDelete.name} was deleted successfully.`)
      setContactToDelete(null)
    } catch (error) {
      setDeleteError(error.message || 'Unable to delete this contact. Please try again.')
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="leads-management-page contacts-management-page">
      <div className="leads-page-heading">
        <div>
          <p className="panel-kicker">Customer relationships</p>
          <h2>Manage your contacts</h2>
          <p className="leads-page-description">
            Find the people connected to each customer account.
          </p>
        </div>
        <button
          className="button button--primary add-lead-button"
          disabled={!selectedCustomerId || isLoadingCustomers || Boolean(customersError)}
          onClick={openCreateForm}
          type="button"
        >
          <Plus size={17} strokeWidth={2.2} aria-hidden="true" />
          Add Contact
        </button>
      </div>

      {notice && (
        <div aria-live="polite" className="lead-notice" role="status">
          <span className="lead-notice-icon"><Check size={14} aria-hidden="true" /></span>
          <span>{notice}</span>
          <button aria-label="Dismiss message" onClick={() => setNotice('')} type="button">
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="contacts-customer-picker">
        <label className="contacts-picker-label" htmlFor="contacts-customer-select">
          Customer
        </label>
        <label className="lead-filter contacts-customer-select">
          <span className="sr-only">Select a customer to view their contacts</span>
          <select
            disabled={isLoadingCustomers || Boolean(customersError) || customers.length === 0}
            id="contacts-customer-select"
            onChange={(event) => {
              setSelectedCustomerId(event.target.value)
              setContactsAttempt(0)
              setSearchQuery('')
            }}
            value={selectedCustomerId}
          >
            {customers.length === 0 ? (
              <option value="">Select a customer</option>
            ) : customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name} · {customer.company}
              </option>
            ))}
          </select>
          <ChevronDown size={15} aria-hidden="true" />
        </label>
      </div>

      <section aria-label="Contact records" className="panel lead-management-panel">
        {isLoadingCustomers ? (
          <div aria-live="polite" className="leads-empty-state" role="status">
            <h3>Loading customers...</h3>
            <p>Getting customer accounts for your contacts.</p>
          </div>
        ) : customersError ? (
          <div aria-live="assertive" className="leads-empty-state" role="alert">
            <h3>Unable to load customers</h3>
            <p>{customersError}</p>
            <button
              className="button button--secondary"
              onClick={() => setCustomersAttempt((attempt) => attempt + 1)}
              type="button"
            >
              Try again
            </button>
          </div>
        ) : customers.length === 0 ? (
          <div aria-live="polite" className="leads-empty-state" role="status">
            <h3>No customers available</h3>
            <p>Add a customer before viewing or creating associated contacts.</p>
          </div>
        ) : (
          <>
            <div className="lead-management-toolbar">
              <label className="lead-search-field">
                <Search size={16} aria-hidden="true" />
                <span className="sr-only">Search contacts</span>
                <input
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search contacts..."
                  type="search"
                  value={searchQuery}
                />
                {searchQuery && (
                  <button
                    aria-label="Clear contact search"
                    className="clear-search-button"
                    onClick={() => setSearchQuery('')}
                    type="button"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                )}
              </label>
              {selectedCustomer && (
                <p className="contacts-selected-customer">
                  Contacts for <strong>{selectedCustomer.name}</strong>
                </p>
              )}
            </div>

            {isLoadingContacts ? (
              <div aria-live="polite" className="leads-empty-state" role="status">
                <h3>Loading contacts...</h3>
                <p>Getting contacts for this customer.</p>
              </div>
            ) : contactsError ? (
              <div aria-live="assertive" className="leads-empty-state" role="alert">
                <h3>Unable to load contacts</h3>
                <p>{contactsError}</p>
                <button
                  className="button button--secondary"
                  onClick={() => setContactsAttempt((attempt) => attempt + 1)}
                  type="button"
                >
                  Try again
                </button>
              </div>
            ) : contacts.length === 0 ? (
              <div aria-live="polite" className="leads-empty-state" role="status">
                <h3>No contacts for this customer</h3>
                <p>Contacts associated with this account will appear here.</p>
              </div>
            ) : visibleContacts.length === 0 ? (
              <div aria-live="polite" className="leads-empty-state" role="status">
                <h3>No contacts found</h3>
                <p>Try another name, email, phone number, or role.</p>
              </div>
            ) : (
              <>
                <div aria-live="polite" className="lead-results-summary">
                  <strong>{visibleContacts.length}</strong>
                  {visibleContacts.length === 1 ? ' contact' : ' contacts'} for this customer
                </div>
                <div
                  aria-label="Contact records table. Scroll horizontally to view all columns."
                  className="management-table-scroll"
                  role="region"
                  tabIndex={0}
                >
                  <table className="management-table contacts-table">
                    <thead>
                      <tr>
                        <th scope="col">Name</th>
                        <th scope="col">Email</th>
                        <th scope="col">Phone</th>
                        <th scope="col">Job Title</th>
                        <th scope="col">Department</th>
                        <th scope="col"><span className="sr-only">Actions</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleContacts.map((contact) => (
                        <tr key={contact.id}>
                          <td className="contacts-name">{contact.name}</td>
                          <td>
                            {contact.email ? (
                              <a className="management-contact-link" href={`mailto:${contact.email}`}>
                                {contact.email}
                              </a>
                            ) : '—'}
                          </td>
                          <td>
                            {contact.phone ? (
                              <a className="management-contact-link" href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`}>
                                {contact.phone}
                              </a>
                            ) : '—'}
                          </td>
                          <td>{contact.jobTitle || '—'}</td>
                          <td>{contact.department || '—'}</td>
                          <td>
                            <div className="lead-row-actions">
                              <button
                                aria-label={`Edit ${contact.name}`}
                                className="lead-action-button"
                                onClick={() => openEditForm(contact)}
                                type="button"
                              >
                                <Pencil size={15} aria-hidden="true" />
                              </button>
                              <button
                                aria-label={`Delete ${contact.name}`}
                                className="lead-action-button lead-action-button--danger"
                                onClick={() => openDeleteDialog(contact)}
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
              </>
            )}
          </>
        )}
      </section>

      {isFormOpen && (
        <ContactFormModal
          contact={contactToEdit}
          customers={customers}
          fieldErrors={fieldErrors}
          isSaving={isSaving}
          onClose={closeForm}
          onSave={saveContact}
          saveError={saveError}
          selectedCustomerId={selectedCustomerId}
        />
      )}
      {contactToDelete && (
        <ContactDeleteDialog
          contact={contactToDelete}
          error={deleteError}
          isDeleting={isDeleting}
          onCancel={() => setContactToDelete(null)}
          onConfirm={confirmDelete}
        />
      )}
    </div>
  )
}

export default ContactsPage
