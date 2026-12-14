import { ChevronLeft, ChevronRight } from 'lucide-react'

function CustomerPagination({ currentPage, onPageChange, pageSize, totalItems }) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  const firstItem = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1
  const lastItem = Math.min(currentPage * pageSize, totalItems)
  const pageNumbers = Array.from({ length: totalPages }, (_, index) => index + 1)

  return (
    <div className="lead-pagination">
      <p className="pagination-summary">
        Showing <strong>{firstItem}-{lastItem}</strong> of <strong>{totalItems}</strong> customers
      </p>
      <nav aria-label="Customers pagination" className="pagination-controls">
        <button
          aria-label="Previous page"
          className="pagination-arrow"
          disabled={currentPage === 1}
          onClick={() => onPageChange(currentPage - 1)}
          type="button"
        >
          <ChevronLeft size={16} aria-hidden="true" />
          <span>Previous</span>
        </button>
        <div className="pagination-pages">
          {pageNumbers.map((pageNumber) => (
            <button
              aria-current={pageNumber === currentPage ? 'page' : undefined}
              aria-label={`Page ${pageNumber}`}
              className={`pagination-page ${pageNumber === currentPage ? 'pagination-page--active' : ''}`}
              key={pageNumber}
              onClick={() => onPageChange(pageNumber)}
              type="button"
            >
              {pageNumber}
            </button>
          ))}
        </div>
        <button
          aria-label="Next page"
          className="pagination-arrow"
          disabled={currentPage === totalPages || totalItems === 0}
          onClick={() => onPageChange(currentPage + 1)}
          type="button"
        >
          <span>Next</span>
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </nav>
    </div>
  )
}

export default CustomerPagination
