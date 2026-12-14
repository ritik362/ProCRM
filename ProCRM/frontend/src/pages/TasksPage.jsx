import { useEffect, useMemo, useState } from 'react'
import { Check, ChevronDown, Pencil, Plus, Search, X } from 'lucide-react'
import TaskFormModal from '../components/TaskFormModal.jsx'

const API_BASE_URL = 'http://localhost:5000/api'
const PAGE_SIZE = 8
const taskStatuses = ['Pending', 'In Progress', 'Completed']
const taskPriorities = ['Low', 'Medium', 'High']

function normalizeRecord(record) {
  const { _id, ...fields } = record
  return { ...fields, id: record.id ?? _id }
}

function formatDueDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  }).format(date)
}

function getRelatedRecord(task, customersById, leadsById) {
  if (task.customerId) {
    return `Customer · ${customersById.get(task.customerId) ?? task.customerId}`
  }
  if (task.leadId) {
    return `Lead · ${leadsById.get(task.leadId) ?? task.leadId}`
  }
  return '—'
}

function TasksPage() {
  const [tasks, setTasks] = useState([])
  const [customers, setCustomers] = useState([])
  const [leads, setLeads] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [priorityFilter, setPriorityFilter] = useState('all')
  const [currentPage, setCurrentPage] = useState(1)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [taskToEdit, setTaskToEdit] = useState(null)
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadRecords() {
      setIsLoading(true)
      setLoadError('')

      try {
        const endpoints = ['tasks', 'customers', 'leads']
        const responses = await Promise.all(endpoints.map((endpoint) =>
          fetch(`${API_BASE_URL}/${endpoint}`, { signal: controller.signal }),
        ))
        const responseBodies = await Promise.all(responses.map((response) =>
          response.json().catch(() => null),
        ))

        const failedResponseIndex = responses.findIndex((response) => !response.ok)
        if (failedResponseIndex !== -1) {
          throw new Error(
            responseBodies[failedResponseIndex]?.message ||
              `Unable to load ${endpoints[failedResponseIndex]}.`,
          )
        }

        if (responseBodies.some((body) => !Array.isArray(body))) {
          throw new Error('The server returned an unexpected Tasks response.')
        }

        setTasks(responseBodies[0].map(normalizeRecord))
        setCustomers(responseBodies[1].map(normalizeRecord))
        setLeads(responseBodies[2].map(normalizeRecord))
      } catch (error) {
        if (error.name !== 'AbortError') {
          setLoadError(error.message || 'Unable to load tasks.')
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }

    loadRecords()
    return () => controller.abort()
  }, [loadAttempt])

  const filteredTasks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return tasks.filter((task) => {
      const matchesTitle = !query || (task.title ?? '').toLowerCase().includes(query)
      const matchesStatus = statusFilter === 'all' || task.status === statusFilter
      const matchesPriority = priorityFilter === 'all' || task.priority === priorityFilter
      return matchesTitle && matchesStatus && matchesPriority
    })
  }, [priorityFilter, searchQuery, statusFilter, tasks])

  const totalPages = Math.max(1, Math.ceil(filteredTasks.length / PAGE_SIZE))
  const displayedPage = Math.min(currentPage, totalPages)
  const pageTasks = filteredTasks.slice(
    (displayedPage - 1) * PAGE_SIZE,
    displayedPage * PAGE_SIZE,
  )
  const firstItem = filteredTasks.length === 0 ? 0 : (displayedPage - 1) * PAGE_SIZE + 1
  const lastItem = Math.min(displayedPage * PAGE_SIZE, filteredTasks.length)
  const pageNumbers = Array.from({ length: totalPages }, (_, index) => index + 1)
  const customersById = new Map(customers.map((customer) => [customer.id, customer.name]))
  const leadsById = new Map(leads.map((lead) => [lead.id, lead.name]))

  function changeSearch(value) {
    setSearchQuery(value)
    setCurrentPage(1)
  }

  function changeStatusFilter(event) {
    setStatusFilter(event.target.value)
    setCurrentPage(1)
  }

  function changePriorityFilter(event) {
    setPriorityFilter(event.target.value)
    setCurrentPage(1)
  }

  function openCreateForm() {
    setTaskToEdit(null)
    setSaveError('')
    setFieldErrors({})
    setIsFormOpen(true)
  }

  function openEditForm(task) {
    setTaskToEdit(task)
    setSaveError('')
    setFieldErrors({})
    setIsFormOpen(true)
  }

  function closeForm() {
    if (isSaving) return
    setIsFormOpen(false)
    setTaskToEdit(null)
    setSaveError('')
    setFieldErrors({})
  }

  async function saveTask(values) {
    const isEditing = Boolean(taskToEdit)
    setIsSaving(true)
    setSaveError('')
    setFieldErrors({})

    try {
      const endpoint = isEditing
        ? `${API_BASE_URL}/tasks/${encodeURIComponent(taskToEdit.id)}`
        : `${API_BASE_URL}/tasks`
      const response = await fetch(endpoint, {
        method: isEditing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: values.title,
          description: values.description,
          priority: values.priority,
          status: values.status,
          dueDate: values.dueDate ? new Date(values.dueDate).toISOString() : null,
          assignee: values.assignee || null,
          customerId: values.relatedType === 'customer' ? values.customerId : null,
          leadId: values.relatedType === 'lead' ? values.leadId : null,
        }),
      })
      const responseBody = await response.json().catch(() => null)

      if (!response.ok) {
        if (responseBody?.errors && typeof responseBody.errors === 'object') {
          setFieldErrors(responseBody.errors)
        }
        throw new Error(responseBody?.message || 'Unable to save this task. Please try again.')
      }

      if (!responseBody || typeof responseBody !== 'object' || Array.isArray(responseBody)) {
        throw new Error('The server returned an unexpected response while saving the task.')
      }

      const savedTask = normalizeRecord(responseBody)
      if (!savedTask.id) {
        throw new Error('The server did not return the saved task identifier.')
      }

      setNotice(`${savedTask.title} was ${isEditing ? 'updated' : 'created'} successfully.`)
      if (!isEditing) setCurrentPage(1)
      setIsFormOpen(false)
      setTaskToEdit(null)
      setLoadAttempt((attempt) => attempt + 1)
    } catch (error) {
      setSaveError(error.message || 'Unable to save this task. Please try again.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="leads-management-page tasks-management-page">
      <div className="leads-page-heading">
        <div>
          <p className="panel-kicker">Team productivity</p>
          <h2>Manage your tasks</h2>
          <p className="leads-page-description">
            Keep important work, ownership, and due dates in one place.
          </p>
        </div>
        <button
          className="button button--primary add-lead-button"
          disabled={isLoading || Boolean(loadError)}
          onClick={openCreateForm}
          type="button"
        >
          <Plus size={17} strokeWidth={2.2} aria-hidden="true" />
          Add Task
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

      <section aria-label="Task management table" className="panel lead-management-panel">
        <div className="lead-management-toolbar">
          <label className="lead-search-field">
            <Search size={16} aria-hidden="true" />
            <span className="sr-only">Search tasks by title</span>
            <input
              onChange={(event) => changeSearch(event.target.value)}
              placeholder="Search task title..."
              type="search"
              value={searchQuery}
            />
            {searchQuery && (
              <button
                aria-label="Clear task search"
                className="clear-search-button"
                onClick={() => changeSearch('')}
                type="button"
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </label>

          <div className="lead-filter-group">
            <span className="filter-label">Filters</span>
            <label className="lead-filter">
              <span className="sr-only">Filter by task status</span>
              <select onChange={changeStatusFilter} value={statusFilter}>
                <option value="all">All statuses</option>
                {taskStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
              </select>
              <ChevronDown size={14} aria-hidden="true" />
            </label>
            <label className="lead-filter">
              <span className="sr-only">Filter by task priority</span>
              <select onChange={changePriorityFilter} value={priorityFilter}>
                <option value="all">All priorities</option>
                {taskPriorities.map((priority) => <option key={priority} value={priority}>{priority}</option>)}
              </select>
              <ChevronDown size={14} aria-hidden="true" />
            </label>
          </div>
        </div>

        {isLoading ? (
          <div aria-live="polite" className="leads-empty-state" role="status">
            <h3>Loading tasks...</h3>
            <p>Getting your latest tasks and related records.</p>
          </div>
        ) : loadError ? (
          <div aria-live="assertive" className="leads-empty-state" role="alert">
            <h3>Unable to load tasks</h3>
            <p>{loadError}</p>
            <button
              className="button button--secondary"
              onClick={() => setLoadAttempt((attempt) => attempt + 1)}
              type="button"
            >
              Try again
            </button>
          </div>
        ) : tasks.length === 0 ? (
          <div aria-live="polite" className="leads-empty-state" role="status">
            <h3>No tasks yet</h3>
            <p>Tasks created for your workspace will appear here.</p>
          </div>
        ) : filteredTasks.length === 0 ? (
          <div aria-live="polite" className="leads-empty-state" role="status">
            <h3>No tasks found</h3>
            <p>Try changing your search or filters.</p>
          </div>
        ) : (
          <>
            <div aria-live="polite" className="lead-results-summary">
              <strong>{filteredTasks.length}</strong>
              {filteredTasks.length === 1 ? ' task' : ' tasks'} match your search and filters
            </div>
            <div
              aria-label="Task records table. Scroll horizontally to view all columns."
              className="management-table-scroll"
              role="region"
              tabIndex={0}
            >
              <table className="management-table tasks-table">
                <thead>
                  <tr>
                    <th scope="col">Task Title</th>
                    <th scope="col">Priority</th>
                    <th scope="col">Status</th>
                    <th scope="col">Due Date</th>
                    <th scope="col">Assigned To</th>
                    <th scope="col">Related Customer or Lead</th>
                    <th scope="col"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {pageTasks.map((task) => (
                    <tr key={task.id}>
                      <td className="task-title-cell">{task.title}</td>
                      <td>
                        <span className={`priority-pill priority-pill--${(task.priority ?? 'medium').toLowerCase()}`}>
                          {task.priority ?? 'Medium'}
                        </span>
                      </td>
                      <td>
                        <span className={`task-status-badge task-status-badge--${(task.status ?? 'pending').toLowerCase().replace(/\s+/g, '-')}`}>
                          {task.status ?? 'Pending'}
                        </span>
                      </td>
                      <td className="management-date">{formatDueDate(task.dueDate)}</td>
                      <td>{task.assignee || '—'}</td>
                      <td>{getRelatedRecord(task, customersById, leadsById)}</td>
                      <td>
                        <button
                          aria-label={`Edit ${task.title}`}
                          className="lead-action-button"
                          onClick={() => openEditForm(task)}
                          type="button"
                        >
                          <Pencil size={15} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="lead-pagination">
              <p className="pagination-summary">
                Showing <strong>{firstItem}-{lastItem}</strong> of <strong>{filteredTasks.length}</strong> tasks
              </p>
              <nav aria-label="Tasks pagination" className="pagination-controls">
                <button
                  aria-label="Previous page"
                  className="pagination-arrow"
                  disabled={displayedPage === 1}
                  onClick={() => setCurrentPage(displayedPage - 1)}
                  type="button"
                >
                  <span>Previous</span>
                </button>
                <div className="pagination-pages">
                  {pageNumbers.map((pageNumber) => (
                    <button
                      aria-current={pageNumber === displayedPage ? 'page' : undefined}
                      aria-label={`Page ${pageNumber}`}
                      className={`pagination-page ${pageNumber === displayedPage ? 'pagination-page--active' : ''}`}
                      key={pageNumber}
                      onClick={() => setCurrentPage(pageNumber)}
                      type="button"
                    >
                      {pageNumber}
                    </button>
                  ))}
                </div>
                <button
                  aria-label="Next page"
                  className="pagination-arrow"
                  disabled={displayedPage === totalPages}
                  onClick={() => setCurrentPage(displayedPage + 1)}
                  type="button"
                >
                  <span>Next</span>
                </button>
              </nav>
            </div>
          </>
        )}
      </section>

      {isFormOpen && (
        <TaskFormModal
          customers={customers}
          fieldErrors={fieldErrors}
          isSaving={isSaving}
          leads={leads}
          onClose={closeForm}
          onSave={saveTask}
          saveError={saveError}
          task={taskToEdit}
        />
      )}
    </div>
  )
}

export default TasksPage
