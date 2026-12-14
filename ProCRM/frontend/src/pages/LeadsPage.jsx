import { useCallback, useEffect, useMemo, useState } from 'react'
import { Check, ChevronDown, Filter, Plus, Search, X } from 'lucide-react'
import DeleteLeadDialog from '../components/DeleteLeadDialog.jsx'
import LeadFormModal from '../components/LeadFormModal.jsx'
import LeadPagination from '../components/LeadPagination.jsx'
import LeadsTable from '../components/LeadsTable.jsx'
import { leadSources, leadStatuses } from '../utils/leadData.js'

const PAGE_SIZE = 8

function LeadsPage({ onSearchChange, searchQuery }) {
  const [leads, setLeads] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [statusFilter, setStatusFilter] = useState('all')
  const [sourceFilter, setSourceFilter] = useState('all')
  const [currentPage, setCurrentPage] = useState(1)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [leadToEdit, setLeadToEdit] = useState(null)
  const [leadToDelete, setLeadToDelete] = useState(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadLeads() {
      setIsLoading(true)
      setLoadError('')

      try {
        const response = await fetch('http://localhost:5000/api/leads', {
          signal: controller.signal,
        })
        const responseBody = await response.json().catch(() => null)

        if (!response.ok) {
          throw new Error(responseBody?.message || 'Unable to load leads.')
        }

        if (!Array.isArray(responseBody)) {
          throw new Error('The server returned an unexpected leads response.')
        }

        setLeads(responseBody.map(({ _id, ...lead }) => ({
          ...lead,
          id: lead.id ?? _id,
        })))
      } catch (error) {
        if (error.name !== 'AbortError') {
          setLoadError(error.message || 'Unable to load leads.')
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }

    loadLeads()
    return () => controller.abort()
  }, [loadAttempt])

  const filteredLeads = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    return leads.filter((lead) => {
      const matchesQuery =
        !query ||
        [lead.name, lead.email, lead.company].some((value) =>
          value.toLowerCase().includes(query),
        )
      const matchesStatus = statusFilter === 'all' || lead.status === statusFilter
      const matchesSource = sourceFilter === 'all' || lead.source === sourceFilter

      return matchesQuery && matchesStatus && matchesSource
    })
  }, [leads, searchQuery, sourceFilter, statusFilter])

  const totalPages = Math.max(1, Math.ceil(filteredLeads.length / PAGE_SIZE))
  const displayedPage = Math.min(currentPage, totalPages)
  const pageLeads = filteredLeads.slice(
    (displayedPage - 1) * PAGE_SIZE,
    displayedPage * PAGE_SIZE,
  )

  const closeForm = useCallback(() => {
    setIsFormOpen(false)
    setLeadToEdit(null)
  }, [])

  function changeSearch(query) {
    onSearchChange(query)
    setCurrentPage(1)
  }

  function changeStatusFilter(event) {
    setStatusFilter(event.target.value)
    setCurrentPage(1)
  }

  function changeSourceFilter(event) {
    setSourceFilter(event.target.value)
    setCurrentPage(1)
  }

  function openCreateForm() {
    setLeadToEdit(null)
    setSaveError('')
    setIsFormOpen(true)
  }

  function openEditForm(lead) {
    setLeadToEdit(lead)
    setSaveError('')
    setIsFormOpen(true)
  }

  async function saveLead(values) {
    const isEditing = Boolean(leadToEdit)
    setIsSaving(true)
    setSaveError('')

    try {
      const endpoint = isEditing
        ? `http://localhost:5000/api/leads/${encodeURIComponent(leadToEdit.id)}`
        : 'http://localhost:5000/api/leads'
      const response = await fetch(endpoint, {
        method: isEditing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: values.name,
          email: values.email,
          phone: values.phone,
          company: values.company,
          source: values.source,
          status: values.status,
          assignedTo: values.assignedTo,
          notes: values.notes,
        }),
      })
      const responseBody = await response.json().catch(() => null)

      if (!response.ok) {
        const fieldErrors = responseBody?.errors
          ? Object.entries(responseBody.errors).map(([field, message]) => `${field}: ${message}`)
          : []
        const errorMessage = [responseBody?.message, ...fieldErrors].filter(Boolean).join(' ')
        throw new Error(errorMessage || 'Unable to save this lead. Please try again.')
      }

      if (!responseBody || typeof responseBody !== 'object' || Array.isArray(responseBody)) {
        throw new Error('The server returned an unexpected response while saving the lead.')
      }

      const { _id, ...leadFields } = responseBody
      const createdLead = { ...leadFields, id: leadFields.id ?? _id }

      if (!createdLead.id) {
        throw new Error('The server did not return the saved lead identifier.')
      }

      if (isEditing) {
        setLeads((currentLeads) => currentLeads.map((lead) =>
          lead.id === createdLead.id ? createdLead : lead,
        ))
        setNotice(`${createdLead.name} was updated and saved.`)
      } else {
        setLeads((currentLeads) => [createdLead, ...currentLeads])
        setCurrentPage(1)
        setNotice(`${createdLead.name} was saved and added to your leads.`)
      }
      setIsFormOpen(false)
      setLeadToEdit(null)
    } catch (error) {
      setSaveError(error.message || 'Unable to save this lead. Please try again.')
    } finally {
      setIsSaving(false)
    }
  }

  function openDeleteDialog(lead) {
    setLeadToDelete(lead)
    setDeleteError('')
  }

  async function confirmDelete() {
    if (!leadToDelete) return

    setIsDeleting(true)
    setDeleteError('')

    try {
      const response = await fetch(`http://localhost:5000/api/leads/${encodeURIComponent(leadToDelete.id)}`, {
        method: 'DELETE',
      })
      const responseBody = await response.json().catch(() => null)

      if (!response.ok) {
        throw new Error(responseBody?.message || 'Unable to delete this lead. Please try again.')
      }

      if (responseBody?.status !== 'success') {
        throw new Error('The server did not confirm the lead deletion.')
      }

      setLeads((currentLeads) =>
        currentLeads.filter((lead) => lead.id !== leadToDelete.id),
      )
      setNotice(`${leadToDelete.name} was deleted.`)
      setLeadToDelete(null)
    } catch (error) {
      setDeleteError(error.message || 'Unable to delete this lead. Please try again.')
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="leads-management-page">
      <div className="leads-page-heading">
        <div>
          <p className="panel-kicker">Sales pipeline</p>
          <h2>Manage your leads</h2>
          <p className="leads-page-description">
            Track prospects, qualify opportunities, and keep every conversation moving.
          </p>
        </div>
        <button className="button button--primary add-lead-button" onClick={openCreateForm} type="button">
          <Plus size={17} strokeWidth={2.2} aria-hidden="true" />
          Add new lead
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

      <section aria-label="Lead management table" className="panel lead-management-panel">
        <div className="lead-management-toolbar">
          <label className="lead-search-field">
            <Search size={16} aria-hidden="true" />
            <span className="sr-only">Search leads by name, email, or company</span>
            <input
              onChange={(event) => changeSearch(event.target.value)}
              placeholder="Search name, email, company..."
              type="search"
              value={searchQuery}
            />
            {searchQuery && (
              <button
                aria-label="Clear lead search"
                className="clear-search-button"
                onClick={() => changeSearch('')}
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
              <span className="sr-only">Filter by status</span>
              <select
                onChange={changeStatusFilter}
                value={statusFilter}
              >
                <option value="all">All statuses</option>
                {leadStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
              </select>
              <ChevronDown size={14} aria-hidden="true" />
            </label>
            <label className="lead-filter">
              <span className="sr-only">Filter by source</span>
              <select
                onChange={changeSourceFilter}
                value={sourceFilter}
              >
                <option value="all">All sources</option>
                {leadSources.map((source) => <option key={source} value={source}>{source}</option>)}
              </select>
              <ChevronDown size={14} aria-hidden="true" />
            </label>
          </div>
        </div>

        {isLoading ? (
          <div aria-live="polite" className="leads-empty-state" role="status">
            <h3>Loading leads…</h3>
            <p>Getting the latest leads from your workspace.</p>
          </div>
        ) : loadError ? (
          <div aria-live="assertive" className="leads-empty-state" role="alert">
            <h3>We couldn’t load your leads</h3>
            <p>{loadError}</p>
            <button
              className="button button--secondary"
              onClick={() => setLoadAttempt((attempt) => attempt + 1)}
              type="button"
            >
              Try again
            </button>
          </div>
        ) : leads.length === 0 ? (
          <div aria-live="polite" className="leads-empty-state" role="status">
            <h3>No leads yet</h3>
            <p>Add a lead to start building your sales pipeline.</p>
          </div>
        ) : (
          <>
            <div aria-live="polite" className="lead-results-summary">
              <strong>{filteredLeads.length}</strong>
              {filteredLeads.length === 1 ? ' lead' : ' leads'}
              {searchQuery || statusFilter !== 'all' || sourceFilter !== 'all' ? ' match your search and filters' : ' in your pipeline'}
            </div>

            <LeadsTable
              leads={pageLeads}
              onDelete={openDeleteDialog}
              onEdit={openEditForm}
            />
            <LeadPagination
              currentPage={displayedPage}
              onPageChange={setCurrentPage}
              pageSize={PAGE_SIZE}
              totalItems={filteredLeads.length}
            />
          </>
        )}
      </section>

      {isFormOpen && (
        <LeadFormModal
          key={leadToEdit?.id ?? 'new-lead'}
          isSaving={isSaving}
          lead={leadToEdit}
          onClose={closeForm}
          onSave={saveLead}
          saveError={saveError}
        />
      )}
      {leadToDelete && (
        <DeleteLeadDialog
          error={deleteError}
          isDeleting={isDeleting}
          lead={leadToDelete}
          onCancel={() => setLeadToDelete(null)}
          onConfirm={confirmDelete}
        />
      )}
    </div>
  )
}

export default LeadsPage
