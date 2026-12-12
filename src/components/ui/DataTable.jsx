import React, { useState } from 'react'
import {
  useReactTable,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getExpandedRowModel,
  flexRender,
} from '@tanstack/react-table'
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronDoubleLeftIcon,
  ChevronDoubleRightIcon,
  MagnifyingGlassIcon
} from '@heroicons/react/24/outline'
import ListSkeleton from './ListSkeleton.jsx'

// Componente para filtro por columna unificado con el título en la cabecera
function Filter({ column, headerTitle }) {
  const columnFilterValue = column.getFilterValue()
  const meta = column.columnDef.meta || {}
  const filterVariant = meta.filterVariant || column.columnDef.filterVariant
  const filterOptions = meta.filterOptions || column.columnDef.filterOptions
  const rawHeader = column.columnDef.header
  const title = headerTitle || (typeof rawHeader === 'string' ? rawHeader : meta.title || column.id)

  if (filterVariant === 'select' && filterOptions) {
    return (
      <div className="relative w-full">
        <select
          value={(columnFilterValue ?? '')}
          onChange={e => column.setFilterValue(e.target.value === '' ? undefined : e.target.value)}
          className="w-full text-[11px] font-bold py-1.5 px-2 border border-slate-200/80 dark:border-slate-700/80 rounded-xl bg-white/50 dark:bg-slate-900/50 text-slate-700 dark:text-slate-200 outline-none focus:ring-2 focus:ring-[#01a59c]/30 focus:border-[#01a59c] transition-all cursor-pointer shadow-2xs uppercase tracking-wider"
        >
          <option value="">{title}: TODOS</option>
          {filterOptions.map(opt => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
    )
  }

  return (
    <div className="relative w-full flex items-center">
      <MagnifyingGlassIcon className="absolute left-2.5 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
      <input
        type="text"
        value={(columnFilterValue ?? '')}
        onChange={e => column.setFilterValue(e.target.value === '' ? undefined : e.target.value)}
        placeholder={title}
        title={`Filtrar por ${title}`}
        className="w-full text-[11px] font-bold py-1.5 pl-7 pr-6 border border-slate-200/80 dark:border-slate-700/80 rounded-xl bg-white/50 dark:bg-slate-900/50 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-[#01a59c]/30 focus:border-[#01a59c] transition-all placeholder:text-slate-500 dark:placeholder:text-slate-400 placeholder:font-bold placeholder:uppercase placeholder:tracking-wider shadow-2xs"
      />
      {columnFilterValue ? (
        <button
          type="button"
          onClick={() => column.setFilterValue(undefined)}
          className="absolute right-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-0.5"
          title="Limpiar filtro"
        >
          <span className="text-xs font-bold leading-none">&times;</span>
        </button>
      ) : null}
    </div>
  )
}

export function DataTable({
  data,
  columns,
  pagination = true,
  manualPagination = false,
  totalRows = undefined,
  paginationState = undefined,
  onPaginationChange = undefined,
  pageSizeOptions = [10, 20, 30, 40, 50],
  getRowClassName,
  onFilteredData,
  renderExpandedRow,
  expanded: controlledExpanded,
  onExpandedChange: controlledSetExpanded,
  columnFilters: controlledColumnFilters,
  onColumnFiltersChange: controlledSetColumnFilters,
  getRowId: getRowIdProp,
  loading = false,
  isLoading = false,
  emptyMessage = 'No se encontraron resultados que coincidan con la búsqueda.',
  className = '',
  maxHeight = '65vh',
  stickyHeader = true
}) {
  const estaCargando = loading || isLoading
  const [internalColumnFilters, setInternalColumnFilters] = useState([])
  const [internalExpanded, setInternalExpanded] = useState({})

  const isControlledColumnFilters = controlledColumnFilters !== undefined
  const columnFilters = isControlledColumnFilters ? controlledColumnFilters : internalColumnFilters
  const setColumnFilters = isControlledColumnFilters ? controlledSetColumnFilters : setInternalColumnFilters

  const isControlledExpanded = controlledExpanded !== undefined
  const expanded = isControlledExpanded ? controlledExpanded : internalExpanded
  const onExpandedChange = isControlledExpanded ? controlledSetExpanded : setInternalExpanded

  const manualPageSize = paginationState?.pageSize || 20
  const computedPageCount = manualPagination
    ? Math.max(1, Math.ceil((totalRows ?? data.length) / manualPageSize))
    : undefined

  const table = useReactTable({
    data,
    columns,
    getRowId: getRowIdProp || ((row, idx) => (row?.id !== undefined ? String(row.id) : String(idx))),
    state: {
      columnFilters,
      ...(manualPagination && paginationState ? { pagination: paginationState } : {}),
      ...(renderExpandedRow ? { expanded } : {})
    },
    ...(manualPagination
      ? {
        manualPagination: true,
        pageCount: computedPageCount,
        ...(onPaginationChange ? { onPaginationChange } : {})
      }
      : {}),
    onColumnFiltersChange: setColumnFilters,
    ...(renderExpandedRow
      ? {
        onExpandedChange,
        getExpandedRowModel: getExpandedRowModel(),
        getRowCanExpand: () => true
      }
      : {}),
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: pagination && !manualPagination ? getPaginationRowModel() : undefined,
    columnResizeMode: 'onChange',
  })

  const currentPageIndex = table.getState().pagination.pageIndex
  const currentPageSize = table.getState().pagination.pageSize
  const totalPages = Math.max(1, table.getPageCount() || 1)
  const [pageInput, setPageInput] = useState(String(currentPageIndex + 1))

  React.useEffect(() => {
    setPageInput(String(currentPageIndex + 1))
  }, [currentPageIndex])

  // Notificar al componente padre cuando cambien los datos filtrados en la tabla
  React.useEffect(() => {
    if (onFilteredData) {
      const filteredRows = table.getFilteredRowModel().rows.map(r => r.original)
      onFilteredData(filteredRows)
    }
  }, [table.getFilteredRowModel().rows, onFilteredData])

  return (
    <div className={`w-full flex flex-col glass-card bg-white/45 dark:bg-slate-900/50 backdrop-blur-md rounded-3xl border border-white/70 dark:border-slate-800/80 overflow-hidden transition-all ${className}`}>
      <div
        className={`overflow-x-auto min-h-[340px] ${maxHeight ? 'overflow-y-auto' : ''}`}
        style={maxHeight ? { maxHeight } : {}}
      >
        <table className="w-full text-sm text-left border-collapse">
          <thead className={stickyHeader ? 'sticky top-0 z-20 shadow-xs' : ''}>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id} className="border-b border-white/50 dark:border-slate-800/70">
                {headerGroup.headers.map((header) => {
                  const isAcciones = header.column.id === 'acciones'
                  const colDef = header.column.columnDef
                  const extraClass = colDef.meta?.headerClassName || colDef.headerClassName || ''
                  const colSize = header.getSize()
                  const hasCustomSize = colDef.size !== undefined
                  const isResizing = header.column.getIsResizing()
                  const thStyle = isAcciones
                    ? { width: '1%', whiteSpace: 'nowrap' }
                    : (hasCustomSize || isResizing || colSize !== 150
                      ? { width: colSize, minWidth: colSize }
                      : {})
                  return (
                    <th
                      key={header.id}
                      colSpan={header.colSpan}
                      className={`px-5 py-3.5 font-semibold text-slate-700/85 dark:text-slate-200/85 group align-top ${
                        stickyHeader ? 'sticky top-0 z-20 bg-white/55 dark:bg-slate-900/60 backdrop-blur-md border-b border-white/50 dark:border-slate-800/70' : ''
                      } ${extraClass}`}
                      style={thStyle}
                    >
                      {header.isPlaceholder ? null : (
                        <div className={`flex flex-col h-full justify-center ${isAcciones ? 'items-center text-center' : ''}`}>
                          {header.column.getCanFilter() ? (
                            <Filter
                              column={header.column}
                              headerTitle={
                                typeof header.column.columnDef.header === 'string'
                                  ? header.column.columnDef.header
                                  : (header.column.columnDef.meta?.title || header.column.id)
                              }
                            />
                          ) : (
                            <div className={`flex items-center gap-1 uppercase tracking-wider text-[11px] font-bold text-slate-700/85 dark:text-slate-200/85 ${isAcciones ? 'justify-center text-center w-full' : 'justify-between'}`}>
                              <span className="truncate">
                                {flexRender(
                                  header.column.columnDef.header,
                                  header.getContext()
                                )}
                              </span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Resizer handle */}
                      {header.column.getCanResize() && (
                        <div
                          onMouseDown={header.getResizeHandler()}
                          onTouchStart={header.getResizeHandler()}
                          className={`absolute right-0 top-1/4 h-1/2 w-1.5 cursor-col-resize rounded-full bg-slate-300 dark:bg-slate-600 opacity-0 group-hover:opacity-100 hover:w-2 hover:bg-blue-500 transition-all ${header.column.getIsResizing() ? 'bg-blue-500 opacity-100 w-2' : ''
                            }`}
                        />
                      )}
                    </th>
                  )
                })}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
            {estaCargando ? (
              <tr>
                <td colSpan={table.getVisibleLeafColumns().length || columns.length} className="p-4">
                  <ListSkeleton rows={5} />
                </td>
              </tr>
            ) : table.getRowModel().rows.length > 0 ? (
              table.getRowModel().rows.map((row) => {
                const customClass = getRowClassName ? getRowClassName(row.original) : ''
                const isExpanded = renderExpandedRow && row.getIsExpanded()
                return (
                  <React.Fragment key={row.id}>
                    <tr
                      className={`transition-colors group/row ${isExpanded
                        ? 'bg-teal-50/20 dark:bg-slate-800/60'
                        : customClass || 'hover:bg-blue-50/40 dark:hover:bg-blue-900/10'
                        }`}
                    >
                      {row.getVisibleCells().map((cell) => {
                        const isAcciones = cell.column.id === 'acciones'
                        const colDef = cell.column.columnDef
                        const cellClass = colDef.meta?.cellClassName || colDef.cellClassName || colDef.className || ''
                        const colSize = cell.column.getSize()
                        const hasCustomSize = colDef.size !== undefined
                        const isResizing = cell.column.getIsResizing()
                        const tdStyle = isAcciones
                          ? { width: '1%', whiteSpace: 'nowrap' }
                          : (hasCustomSize || isResizing || colSize !== 150
                            ? { width: colSize, minWidth: colSize }
                            : {})
                        return (
                          <td
                            key={cell.id}
                            className={`px-3 py-1 text-slate-600 dark:text-slate-300 ${isAcciones ? 'text-center' : ''} ${cellClass}`}
                            style={tdStyle}
                          >
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </td>
                        )
                      })}
                    </tr>
                    {isExpanded && (
                      <tr className="bg-slate-50/70 dark:bg-slate-900/70 border-y border-slate-200/60 dark:border-slate-800/60">
                        <td
                          colSpan={row.getVisibleCells().length}
                          className="p-0"
                        >
                          {renderExpandedRow({ row })}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                )
              })
            ) : (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-6 py-12 text-center text-slate-400 dark:text-slate-500 bg-slate-50/30 dark:bg-slate-900/30"
                >
                  <div className="flex flex-col items-center justify-center gap-2">
                    <MagnifyingGlassIcon className="h-8 w-8 opacity-20" />
                    <p>{emptyMessage}</p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {pagination && (
        <div className="flex flex-col sm:flex-row items-center justify-between px-5 py-4 bg-white/50 dark:bg-slate-900/55 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800 gap-4">
          <div className="flex flex-wrap items-center gap-3 text-sm text-slate-500 dark:text-slate-400">
            <span className="font-medium bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-full">
              Pág {currentPageIndex + 1} de {totalPages}
            </span>
            {manualPagination && totalRows !== undefined && (
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {totalRows === 0
                  ? '0 registros'
                  : `Mostrando ${currentPageIndex * currentPageSize + 1}–${Math.min((currentPageIndex + 1) * currentPageSize, totalRows)} de ${totalRows.toLocaleString('es-PE')} registros`}
              </span>
            )}
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline">Ir a:</span>
              <input
                type="number"
                min="1"
                max={totalPages}
                value={pageInput}
                onChange={e => {
                  const val = e.target.value
                  setPageInput(val)
                  const parsed = Number(val)
                  if (val !== '' && Number.isInteger(parsed) && parsed >= 1 && parsed <= totalPages) {
                    table.setPageIndex(parsed - 1)
                  }
                }}
                onBlur={() => {
                  const parsed = Number(pageInput)
                  if (Number.isFinite(parsed) && parsed >= 1) {
                    const clamped = Math.min(Math.max(1, Math.trunc(parsed)), totalPages)
                    setPageInput(String(clamped))
                    if (clamped - 1 !== currentPageIndex) {
                      table.setPageIndex(clamped - 1)
                    }
                  } else {
                    setPageInput(String(currentPageIndex + 1))
                  }
                }}
                className="w-16 border border-slate-200 dark:border-slate-700 rounded-lg p-1.5 text-center bg-slate-50 dark:bg-slate-800 focus:ring-2 focus:ring-blue-500/50 outline-none transition-all"
              />
            </div>
            <select
              value={currentPageSize}
              onChange={e => {
                table.setPageSize(Number(e.target.value))
              }}
              className="border border-slate-200 dark:border-slate-700 rounded-lg p-1.5 bg-slate-50 dark:bg-slate-800 focus:ring-2 focus:ring-blue-500/50 outline-none cursor-pointer transition-all"
            >
              {pageSizeOptions.map(pageSize => (
                <option key={pageSize} value={pageSize}>
                  {pageSize} filas
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => table.setPageIndex(0)}
              disabled={!table.getCanPreviousPage()}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              title="Primera página"
            >
              <ChevronDoubleLeftIcon className="h-4 w-4" />
            </button>
            <button
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              title="Página anterior"
            >
              <ChevronLeftIcon className="h-4 w-4" />
            </button>
            <button
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              title="Página siguiente"
            >
              <ChevronRightIcon className="h-4 w-4" />
            </button>
            <button
              onClick={() => table.setPageIndex(table.getPageCount() - 1)}
              disabled={!table.getCanNextPage()}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              title="Última página"
            >
              <ChevronDoubleRightIcon className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
