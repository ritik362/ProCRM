import { useCallback, useEffect, useMemo, useState } from 'react'
import { Check, ChevronDown, Filter, Plus, Search, X } from 'lucide-react'
import CustomerDeleteDialog from '../components/CustomerDeleteDialog.jsx'
import CustomerDetailsModal from '../components/CustomerDetailsModal.jsx'
import CustomerFormModal from '../components/CustomerFormModal.jsx'
import CustomerPagination from '../components/CustomerPagination.jsx'
import CustomersTable from '../components/CustomersTable.jsx'
import { customerStatuses, customerTypes } from '../utils/customerData.js'

const PAGE_SIZE = 8

function CustomersPage() {
  const [customers, setCustomers] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [searchQuery, setSearchQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [currentPage, setCurrentPage] = useState(1)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [customerToEdit, setCustomerToEdit] = useState(null)
  const [customerToDelete, setCustomerToDelete] = useState(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [selectedCustomer, setSelectedCustomer] = useState(null)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadCustomers() {
      setIsLoading(true)
      setLoadError('')

      try {
        const response = await fetch('http://localhost:5000/api/customers', {
          signal: controller.signal,
        })
        const responseBody = await response.json().catch(() => null)

        if (!response.ok) {
          throw new Error(responseBody?.message || 'Unable to load customers.')
        }

        if (!Array.isArray(responseBody)) {
          throw new Error('The server returned an unexpected customers response.')
        }

        setCustomers(responseBody.map(({ _id, ...customer }) => ({
          ...customer,
          id: customer.id ?? _id,
        })))
      } catch (error) {
        if (error.name !== 'AbortError') {
          setLoadError(error.message || 'Unable to load customers.')
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }

    loadCustomers()
    return () => controller.abort()
  }, [loadAttempt])

  const filteredCustomers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    return customers.filter((customer) => {
      const matchesQuery =
        !query ||
        [customer.name, customer.email, customer.company].some((value) =>
          value.toLowerCase().includes(query),
        )
      const matchesType = typeFilter === 'all' || customer.customerType === typeFilter
      const matchesStatus = statusFilter === 'all' || customer.status === statusFilter

      return matchesQuery && matchesType && matchesStatus
    })
  }, [customers, searchQuery, statusFilter, typeFilter])

  const totalPages = Math.max(1, Math.ceil(filteredCustomers.length / PAGE_SIZE))
  const displayedPage = Math.min(currentPage, totalPages)
  const pageCustomers = filteredCustomers.slice(
    (displayedPage - 1) * PAGE_SIZE,
    displayedPage * PAGE_SIZE,
  )

  const closeForm = useCallback(() => {
    setIsFormOpen(false)
    setCustomerToEdit(null)
  }, [])

  function openCreateForm() {
    setCustomerToEdit(null)
    setSaveError('')
    setIsFormOpen(true)
  }

  function openEditForm(customer) {
    setSelectedCustomer(null)
    setCustomerToEdit(customer)
    setSaveError('')
    setIsFormOpen(true)
  }

  async function saveCustomer(values) {
    const isEditing = Boolean(customerToEdit)
    setIsSaving(true)
    setSaveError('')

    try {
      const endpoint = isEditing
        ? `http://localhost:5000/api/customers/${encodeURIComponent(customerToEdit.id)}`
        : 'http://localhost:5000/api/customers'
      const response = await fetch(endpoint, {
        method: isEditing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: values.name,
          email: values.email,
          phone: values.phone,
          company: values.company,
          address: values.address,
          customerType: values.customerType,
          status: values.status,
          notes: values.notes,
        }),
      })
      const responseBody = await response.json().catch(() => null)

      if (!response.ok) {
        const fieldErrors = responseBody?.errors
          ? Object.entries(responseBody.errors).map(([field, message]) => `${field}: ${message}`)
          : []
        const errorMessage = [responseBody?.message, ...fieldErrors].filter(Boolean).join(' ')
        throw new Error(errorMessage || 'Unable to save this customer. Please try again.')
      }

      if (!responseBody || typeof responseBody !== 'object' || Array.isArray(responseBody)) {
        throw new Error('The server returned an unexpected response while saving the customer.')
      }

      const { _id, ...customerFields } = responseBody
      const savedCustomer = { ...customerFields, id: customerFields.id ?? _id }

      if (!savedCustomer.id) {
        throw new Error('The server did not return the saved customer identifier.')
      }

      if (isEditing) {
        setCustomers((currentCustomers) => currentCustomers.map((customer) =>
          customer.id === savedCustomer.id ? savedCustomer : customer,
        ))
        setNotice(`${savedCustomer.name} was updated and saved.`)
      } else {
        setCustomers((currentCustomers) => [savedCustomer, ...currentCustomers])
        setCurrentPage(1)
        setNotice(`${savedCustomer.name} was saved and added to your customers.`)
      }
      setIsFormOpen(false)
      setCustomerToEdit(null)
    } catch (error) {
      setSaveError(error.message || 'Unable to save this customer. Please try again.')
    } finally {
      setIsSaving(false)
    }
  }

  function openDeleteDialog(customer) {
    setCustomerToDelete(customer)
    setDeleteError('')
  }

  async function confirmDelete() {
    if (!customerToDelete) return

    setIsDeleting(true)
    setDeleteError('')

    try {
      const response = await fetch(`http://localhost:5000/api/customers/${encodeURIComponent(customerToDelete.id)}`, {
        method: 'DELETE',
      })
      const responseBody = await response.json().catch(() => null)

      if (!response.ok) {
        throw new Error(responseBody?.message || 'Unable to delete this customer. Please try again.')
      }

      if (responseBody?.status !== 'success') {
        throw new Error('The server did not confirm the customer deletion.')
      }

      setCustomers((currentCustomers) =>
        currentCustomers.filter((customer) => customer.id !== customerToDelete.id),
      )
      setNotice(`${customerToDelete.name} was deleted.`)
      setCustomerToDelete(null)
    } catch (error) {
      setDeleteError(error.message || 'Unable to delete this customer. Please try again.')
    } finally {
      setIsDeleting(false)
    }
  }

  function updateSearch(value) {
    setSearchQuery(value)
    setCurrentPage(1)
  }

  function updateTypeFilter(event) {
    setTypeFilter(event.target.value)
    setCurrentPage(1)
  }

  function updateStatusFilter(event) {
    setStatusFilter(event.target.value)
    setCurrentPage(1)
  }

  return (
    <div className="leads-management-page">
      <div className="leads-page-heading">
        <div>
          <p className="panel-kicker">Customer relationships</p>
          <h2>Manage your customers</h2>
          <p className="leads-page-description">
            Keep customer profiles, account details, and relationship history together.
          </p>
        </div>
        <button className="button button--primary add-lead-button" onClick={openCreateForm} type="button">
          <Plus size={17} strokeWidth={2.2} aria-hidden="true" />
          Add customer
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

      <section aria-label="Customer management table" className="panel lead-management-panel">
        <div className="lead-management-toolbar">
          <label className="lead-search-field">
            <Search size={16} aria-hidden="true" />
            <span className="sr-only">Search customers by name, email, or company</span>
            <input
              onChange={(event) => updateSearch(event.target.value)}
              placeholder="Search name, email, company..."
              type="search"
              value={searchQuery}
            />
            {searchQuery && (
              <button
                aria-label="Clear customer search"
                className="clear-search-button"
                onClick={() => updateSearch('')}
                type="button"
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </label>

          <div className="lead-filter-group">
            <span className="filter-label">
              <Filter size={14} aria-hidden="true" />
              Filters
            </span>
            <label className="lead-filter">
              <span className="sr-only">Filter by customer type</span>
              <select onChange={updateTypeFilter} value={typeFilter}>
                <option value="all">All types</option>
                {customerTypes.map((type) => <option key={type} value={type}>{type}</option>)}
              </select>
              <ChevronDown size={14} aria-hidden="true" />
            </label>
            <label className="lead-filter">
              <span className="sr-only">Filter by customer status</span>
              <select onChange={updateStatusFilter} value={statusFilter}>
                <option value="all">All statuses</option>
                {customerStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
              </select>
              <ChevronDown size={14} aria-hidden="true" />
            </label>
          </div>
        </div>

        {isLoading ? (
          <div aria-live="polite" className="leads-empty-state" role="status">
            <h3>Loading customers...</h3>
            <p>Getting the latest customers from your workspace.</p>
          </div>
        ) : loadError ? (
          <div aria-live="assertive" className="leads-empty-state" role="alert">
            <h3>Unable to load customers</h3>
            <p>{loadError}</p>
            <button
              className="button button--secondary"
              onClick={() => setLoadAttempt((attempt) => attempt + 1)}
              type="button"
            >
              Try again
            </button>
          </div>
        ) : customers.length === 0 ? (
          <div aria-live="polite" className="leads-empty-state" role="status">
            <h3>No customers yet</h3>
            <p>Add a customer to start building your accounts.</p>
          </div>
        ) : (
          <>
            <div aria-live="polite" className="lead-results-summary">
              <strong>{filteredCustomers.length}</strong>
              {filteredCustomers.length === 1 ? ' customer' : ' customers'}
              {searchQuery || typeFilter !== 'all' || statusFilter !== 'all'
                ? ' match your search and filters'
                : ' in your accounts'}
            </div>

            <CustomersTable
              customers={pageCustomers}
              onDelete={openDeleteDialog}
              onEdit={openEditForm}
              onView={setSelectedCustomer}
            />
            <CustomerPagination
              currentPage={displayedPage}
              onPageChange={setCurrentPage}
              pageSize={PAGE_SIZE}
              totalItems={filteredCustomers.length}
            />
          </>
        )}
      </section>

      {isFormOpen && (
        <CustomerFormModal
          customer={customerToEdit}
          isSaving={isSaving}
          onClose={closeForm}
          onSave={saveCustomer}
          saveError={saveError}
        />
      )}
      {customerToDelete && (
        <CustomerDeleteDialog
          customer={customerToDelete}
          error={deleteError}
          isDeleting={isDeleting}
          onCancel={() => setCustomerToDelete(null)}
          onConfirm={confirmDelete}
        />
      )}
      {selectedCustomer && (
        <CustomerDetailsModal
          customer={customers.find((customer) => customer.id === selectedCustomer.id) ?? selectedCustomer}
          onClose={() => setSelectedCustomer(null)}
          onEdit={openEditForm}
        />
      )}
    </div>
  )
}

export default CustomersPage
