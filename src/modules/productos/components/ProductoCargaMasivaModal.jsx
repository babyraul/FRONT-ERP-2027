import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDownTrayIcon,
  ArrowUpTrayIcon,
  CheckCircleIcon,
  ClipboardDocumentCheckIcon,
  ClipboardDocumentIcon,
  DocumentArrowUpIcon,
  ExclamationTriangleIcon,
  ShieldCheckIcon,
  XCircleIcon
} from '@heroicons/react/24/outline'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import KpiSummary from '../../../components/ui/KpiSummary.jsx'
import { productoController } from '../controllers/producto.js'
import {
  descargarPlantillaProductos,
  exportarRechazadosExcel,
  formatearLogTexto,
  parsearArchivoProductos
} from '../utils/productosCargaMasivaExcel.js'
import { formatCurrency } from '../../../utils/exportExcel.js'
import { toast } from '../../../utils/toast.js'

const PAGE_SIZE = 100

function generarIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `cmp-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function PaginationBar({ total, page, onPageChange }) {
  if (total <= PAGE_SIZE) return null
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const startIdx = (page - 1) * PAGE_SIZE + 1
  const endIdx = Math.min(page * PAGE_SIZE, total)

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs bg-slate-50/70 dark:bg-slate-800/40 rounded-xl border border-slate-200/80 dark:border-slate-800">
      <span className="text-slate-600 dark:text-slate-300">
        Mostrando <strong>{startIdx}</strong>–<strong>{endIdx}</strong> de <strong>{total}</strong>
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1}
          className="px-2.5 py-1 rounded-lg font-semibold bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          Anterior
        </button>
        <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
          Página {page} de {totalPages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          disabled={page >= totalPages}
          className="px-2.5 py-1 rounded-lg font-semibold bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          Siguiente
        </button>
      </div>
    </div>
  )
}

export default function ProductoCargaMasivaModal({
  isOpen,
  onClose,
  onImportCompleted,
  variant = 'inline'
}) {
  const fileInputRef = useRef(null)

  const [step, setStep] = useState('archivo') // 'archivo' | 'validacion' | 'resultado'
  const [loadingCatalogos, setLoadingCatalogos] = useState(false)
  const [catalogos, setCatalogos] = useState({
    almacenes: [],
    unidades: [],
    categorias: [],
    subcategorias: [],
    tipos_existencia: [],
    tipos_afectacion: []
  })

  const [almacenId, setAlmacenId] = useState('')
  const [fileName, setFileName] = useState('')
  const [parsedRows, setParsedRows] = useState([])
  const [isParsing, setIsParsing] = useState(false)
  const [isValidating, setIsValidating] = useState(false)
  const [isImporting, setIsImporting] = useState(false)

  const [validacionResult, setValidacionResult] = useState(null)
  const [batchIdempotencyKey, setBatchIdempotencyKey] = useState('')
  const [filtroValidacion, setFiltroValidacion] = useState('todos') // 'todos' | 'VALIDO' | 'RECHAZADO' | 'STOCK'
  const [validacionPage, setValidacionPage] = useState(1)
  const [confirmModalOpen, setConfirmModalOpen] = useState(false)

  const [importResult, setImportResult] = useState(null)
  const [resultadoTab, setResultadoTab] = useState('creados') // 'creados' | 'rechazados'
  const [resultadoPage, setResultadoPage] = useState(1)
  const [copiedKey, setCopiedKey] = useState('')

  const resetState = () => {
    setStep('archivo')
    setFileName('')
    setParsedRows([])
    setValidacionResult(null)
    setBatchIdempotencyKey('')
    setFiltroValidacion('todos')
    setValidacionPage(1)
    setConfirmModalOpen(false)
    setImportResult(null)
    setResultadoTab('creados')
    setResultadoPage(1)
    setCopiedKey('')
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  useEffect(() => {
    if (!isOpen) return
    resetState()

    let mounted = true
    const cargar = async () => {
      setLoadingCatalogos(true)
      const res = await productoController.getCatalogosCargaMasiva()
      if (!mounted) return
      setLoadingCatalogos(false)
      if (res.success && res.data) {
        setCatalogos(res.data)
        const almacenes = res.data.almacenes || []
        const principal = almacenes.find((a) => Boolean(a.es_principal)) || almacenes[0]
        setAlmacenId(principal?.id ? String(principal.id) : '')
      } else if (res.error) {
        toast.error('Error al cargar catálogos', res.error)
      }
    }

    cargar()
    return () => {
      mounted = false
    }
  }, [isOpen])

  const almacenOptions = useMemo(() => {
    return (catalogos.almacenes || []).map((alm) => ({
      value: String(alm.id),
      label: alm.nombre,
      sublabel: alm.es_principal ? 'Principal' : alm.codigo || ''
    }))
  }, [catalogos.almacenes])

  const handleDownloadTemplate = () => {
    descargarPlantillaProductos(catalogos)
    toast.success('Plantilla descargada', 'Revise la hoja "Catalogos_Referencia" para ver categorías y unidades válidas.')
  }

  const handleFileSelected = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    setIsParsing(true)
    try {
      const rows = await parsearArchivoProductos(file)
      setFileName(file.name)
      setParsedRows(rows)
      setValidacionResult(null)
      setBatchIdempotencyKey('')
      setValidacionPage(1)
      toast.success('Archivo leído', `${rows.length} fila(s) detectada(s). Pulse "Validar Archivo" para continuar.`)
    } catch (error) {
      setFileName('')
      setParsedRows([])
      setBatchIdempotencyKey('')
      if (fileInputRef.current) fileInputRef.current.value = ''
      toast.error('Archivo inválido', error.message || 'No se pudo procesar el archivo Excel.')
    } finally {
      setIsParsing(false)
    }
  }

  const handleValidar = async () => {
    if (!parsedRows.length) {
      toast.warning('Sin archivo', 'Primero seleccione un archivo Excel con productos.')
      return
    }

    setIsValidating(true)
    const res = await productoController.validarCargaMasiva({
      rows: parsedRows,
      almacen_id: almacenId || null
    })
    setIsValidating(false)

    if (!res.success) {
      toast.error('Error al validar', res.error || 'No se pudo validar el archivo.')
      return
    }

    setValidacionResult(res.data)
    setBatchIdempotencyKey(generarIdempotencyKey())
    setFiltroValidacion(res.data?.resumen?.rechazados > 0 && res.data?.resumen?.validos === 0 ? 'RECHAZADO' : 'todos')
    setValidacionPage(1)
    setStep('validacion')
  }

  const handleSolicitarImportar = () => {
    const validosCount = validacionResult?.resumen?.validos || 0
    if (validosCount === 0) {
      toast.warning('Sin filas válidas', 'No existen productos válidos para importar.')
      return
    }
    setConfirmModalOpen(true)
  }

  const handleConfirmarImportar = async () => {
    if (isImporting) return
    setIsImporting(true)

    let idempotencyKey = batchIdempotencyKey
    if (!idempotencyKey) {
      idempotencyKey = generarIdempotencyKey()
      setBatchIdempotencyKey(idempotencyKey)
    }

    const res = await productoController.ejecutarCargaMasiva(
      {
        rows: parsedRows,
        almacen_id: almacenId || null
      },
      idempotencyKey
    )

    setIsImporting(false)
    setConfirmModalOpen(false)

    if (!res.success) {
      toast.error('Error en carga masiva', res.error || 'No se pudo completar la importación.')
      return
    }

    setImportResult(res.data)
    setResultadoTab(res.data?.rechazados?.length > 0 && res.data?.creados?.length === 0 ? 'rechazados' : 'creados')
    setResultadoPage(1)
    setStep('resultado')
    toast.success('Carga masiva finalizada', res.message || 'Productos importados correctamente.')
    onImportCompleted?.()
  }

  const handleCopyLog = async (datos, tipo) => {
    const texto = formatearLogTexto(datos, tipo)
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(texto)
      }
      setCopiedKey(tipo)
      toast.success('Log copiado', 'El detalle completo se copió al portapapeles.')
      setTimeout(() => setCopiedKey(''), 2500)
    } catch {
      toast.error('No se pudo copiar', 'El navegador bloqueó el acceso al portapapeles.')
    }
  }

  const detalleFiltrado = useMemo(() => {
    const items = validacionResult?.detalle || []
    if (filtroValidacion === 'VALIDO') return items.filter((i) => i.estado === 'VALIDO')
    if (filtroValidacion === 'RECHAZADO') return items.filter((i) => i.estado === 'RECHAZADO')
    if (filtroValidacion === 'STOCK') return items.filter((i) => Number(i.stock_inicial || 0) > 0)
    return items
  }, [validacionResult, filtroValidacion])

  const detallePaginado = useMemo(() => {
    const start = (validacionPage - 1) * PAGE_SIZE
    return detalleFiltrado.slice(start, start + PAGE_SIZE)
  }, [detalleFiltrado, validacionPage])

  const creadosList = importResult?.creados || []
  const rechazadosResultList = importResult?.rechazados || []

  const creadosPaginados = useMemo(() => {
    const start = (resultadoPage - 1) * PAGE_SIZE
    return creadosList.slice(start, start + PAGE_SIZE)
  }, [creadosList, resultadoPage])

  const rechazadosResultPaginados = useMemo(() => {
    const start = (resultadoPage - 1) * PAGE_SIZE
    return rechazadosResultList.slice(start, start + PAGE_SIZE)
  }, [rechazadosResultList, resultadoPage])

  const validacionResumen = validacionResult?.resumen || {
    total_productos: 0,
    validos: 0,
    rechazados: 0,
    con_stock_inicial: 0
  }

  const resultadoResumen = importResult?.resumen || {
    total_productos: 0,
    creados: 0,
    rechazados: 0,
    con_stock_inicial: 0
  }

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        variant={variant}
        title="Carga Masiva de Productos"
        subtitle="Importe productos nuevos desde Excel con códigos autogenerados, validación previa y stock inicial opcional."
        showFooter={false}
        size="5xl"
        maxWidth="max-w-6xl w-full"
      >
        <div className="space-y-5">
          {/* ── PASO 1: DESCARGA DE PLANTILLA Y SELECCIÓN DE ARCHIVO ── */}
          {step === 'archivo' && (
            <div className="space-y-5 animate-in fade-in duration-150">
              {/* Banner de reglas del flujo */}
              <div className="p-4 rounded-2xl bg-teal-50/50 dark:bg-teal-950/20 border border-teal-100 dark:border-teal-900/40 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#01a59c] dark:text-teal-400 uppercase tracking-wider">
                  <ShieldCheckIcon className="h-4 w-4" />
                  <span>Reglas de Importación y Conciliación</span>
                </div>
                <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-1 list-disc list-inside">
                  <li>
                    <strong>Categoría y Subcategoría</strong> deben existir previamente en el sistema; si no coinciden, la fila será rechazada.
                  </li>
                  <li>
                    El campo <strong>stock_inicial</strong> es opcional: si queda vacío o en 0 no generará movimientos en Kárdex.
                  </li>
                  <li>
                    Si existen filas observadas, podrá descargar/copiar el log de errores e importar solo los productos válidos.
                  </li>
                </ul>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Paso A: Plantilla y Almacén */}
                <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/30 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider">
                        1. Descargar Plantilla Excel
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                        Incluye la hoja de catálogos reales (categorías, subcategorías y unidades) de su empresa.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleDownloadTemplate}
                    disabled={loadingCatalogos}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#01a59c] hover:bg-[#018e86] text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <ArrowDownTrayIcon className="h-4 w-4" />
                    <span>{loadingCatalogos ? 'Cargando catálogos...' : 'Descargar Plantilla Excel (.xlsx)'}</span>
                  </button>

                  <div className="pt-2 border-t border-slate-200/80 dark:border-slate-700/60">
                    <SearchableSelect
                      label="Almacén para Stock Inicial (opcional)"
                      options={almacenOptions}
                      value={almacenId}
                      onChange={(val) => {
                        setAlmacenId(String(val || ''))
                        setBatchIdempotencyKey('')
                      }}
                      placeholder="Seleccione almacén destino..."
                      emptyOptionLabel="-- Almacén Principal por defecto --"
                    />
                  </div>
                </div>

                {/* Paso B: Cargar Archivo */}
                <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/30 space-y-4 flex flex-col justify-between">
                  <div>
                    <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider">
                      2. Cargar Archivo Excel / CSV
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      Formatos soportados: <code>.xlsx</code>, <code>.xls</code> y <code>.csv</code> (máximo 15,000 filas por lote).
                    </p>
                  </div>

                  <label className="flex flex-col items-center justify-center gap-2 p-6 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-2xl bg-white/70 dark:bg-slate-900/50 hover:border-[#01a59c] transition-colors cursor-pointer text-center">
                    <DocumentArrowUpIcon className="h-8 w-8 text-[#01a59c]" />
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      {isParsing
                        ? 'Leyendo archivo...'
                        : fileName
                          ? fileName
                          : 'Seleccionar archivo Excel de productos'}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {parsedRows.length > 0
                        ? `${parsedRows.length} fila(s) lista(s) para validar`
                        : 'Haga clic aquí para buscar en su equipo'}
                    </span>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      onClick={(e) => {
                        e.target.value = ''
                      }}
                      onChange={handleFileSelected}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleValidar}
                  disabled={parsedRows.length === 0 || isValidating || isParsing}
                  className="btn-primary px-5 py-2 text-xs font-bold rounded-xl shadow-xs inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  <ShieldCheckIcon className="h-4 w-4" />
                  <span>{isValidating ? 'Validando archivo...' : 'Validar Archivo'}</span>
                </button>
              </div>
            </div>
          )}

          {/* ── PASO 2: RESULTADO DE VALIDACIÓN Y DECISIÓN ── */}
          {step === 'validacion' && validacionResult && (
            <div className="space-y-5 animate-in fade-in duration-150">
              <KpiSummary
                items={[
                  {
                    label: 'Total Productos',
                    value: validacionResumen.total_productos,
                    tone: 'default',
                    active: filtroValidacion === 'todos',
                    onClick: () => {
                      setFiltroValidacion('todos')
                      setValidacionPage(1)
                    }
                  },
                  {
                    label: 'Válidos a Importar',
                    value: validacionResumen.validos,
                    tone: 'teal',
                    active: filtroValidacion === 'VALIDO',
                    onClick: () => {
                      setFiltroValidacion('VALIDO')
                      setValidacionPage(1)
                    }
                  },
                  {
                    label: 'Rechazados',
                    value: validacionResumen.rechazados,
                    tone: 'danger',
                    active: filtroValidacion === 'RECHAZADO',
                    onClick: () => {
                      setFiltroValidacion('RECHAZADO')
                      setValidacionPage(1)
                    }
                  },
                  {
                    label: 'Con Stock Inicial',
                    value: validacionResumen.con_stock_inicial,
                    tone: 'muted',
                    active: filtroValidacion === 'STOCK',
                    onClick: () => {
                      setFiltroValidacion('STOCK')
                      setValidacionPage(1)
                    }
                  }
                ]}
              />

              {validacionResumen.con_stock_inicial > 0 && validacionResult.almacen_resuelto?.nombre && (
                <div className="p-3 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800/50 text-xs text-teal-800 dark:text-teal-200 flex items-center justify-between gap-2">
                  <span>
                    El stock inicial de <strong>{validacionResumen.con_stock_inicial}</strong> producto(s) se registrará en el almacén:{' '}
                    <strong>{validacionResult.almacen_resuelto.nombre}</strong>
                  </span>
                </div>
              )}

              {validacionResumen.rechazados > 0 && (
                <div className="p-3.5 rounded-xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-200">
                    <ExclamationTriangleIcon className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">
                        Se detectaron {validacionResumen.rechazados} producto(s) con observaciones.
                      </p>
                      <p className="text-[11px] opacity-90 mt-0.5">
                        Puede cancelar, exportar/copiar los rechazados para corregirlos o importar de todos modos los{' '}
                        <strong>{validacionResumen.validos}</strong> producto(s) válidos.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopyLog(validacionResult, 'validacion')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-amber-300 dark:border-amber-700 hover:bg-amber-100/60 transition-colors cursor-pointer"
                    >
                      {copiedKey === 'validacion' ? (
                        <ClipboardDocumentCheckIcon className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <ClipboardDocumentIcon className="h-4 w-4" />
                      )}
                      <span>Copiar Log</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => exportarRechazadosExcel(validacionResult.rechazados)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                    >
                      <ArrowDownTrayIcon className="h-4 w-4" />
                      <span>Excel Rechazados</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Tabla directa (.table-container + .table-thead según AGENTS.md) */}
              <div className="table-container max-h-96 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="table-thead">
                    <tr>
                      <th className="px-3 py-2.5 text-left">Fila</th>
                      <th className="px-3 py-2.5 text-left">Producto / Barras</th>
                      <th className="px-3 py-2.5 text-left">Cat. / Subcat.</th>
                      <th className="px-3 py-2.5 text-right">P. Venta</th>
                      <th className="px-3 py-2.5 text-right">Stock Ini.</th>
                      <th className="px-3 py-2.5 text-center">Estado</th>
                      <th className="px-3 py-2.5 text-left">Detalle / Motivos</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                    {detallePaginado.map((item, idx) => {
                      const isOk = item.estado === 'VALIDO'
                      return (
                        <tr
                          key={`${item.fila}-${idx}`}
                          className={
                            isOk
                              ? 'hover:bg-slate-50/60 dark:hover:bg-slate-800/30'
                              : 'bg-rose-50/40 dark:bg-rose-950/15'
                          }
                        >
                          <td className="px-3 py-2.5 font-mono font-bold text-slate-600 dark:text-slate-300">
                            {item.fila}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="font-bold text-slate-800 dark:text-slate-100">{item.nombre}</div>
                            {item.codigo_barra && (
                              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                                {item.codigo_barra}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">
                            <div>{item.categoria_nombre || <span className="italic text-slate-400">Sin cat.</span>}</div>
                            {item.subcategoria_nombre && (
                              <div className="text-[11px] text-slate-400">{item.subcategoria_nombre}</div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono font-semibold text-slate-800 dark:text-slate-200">
                            {formatCurrency(Number(item.precio_venta || 0))}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono">
                            {item.stock_inicial > 0 ? (
                              <span className="font-bold text-teal-700 dark:text-teal-400">
                                +{item.stock_inicial} {item.unidad_medida_id}
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            {isOk ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                                <CheckCircleIcon className="h-3.5 w-3.5" />
                                Válido
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
                                <XCircleIcon className="h-3.5 w-3.5" />
                                Rechazado
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5">
                            {isOk ? (
                              <span className="text-[11px] text-emerald-700 dark:text-emerald-400">
                                Listo ({item.presentaciones_count} pres., código automático)
                              </span>
                            ) : (
                              <ul className="space-y-0.5 text-[11px] text-rose-700 dark:text-rose-300 list-disc list-inside">
                                {(item.errores || []).map((err, eIdx) => (
                                  <li key={eIdx}>{err}</li>
                                ))}
                              </ul>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <PaginationBar
                total={detalleFiltrado.length}
                page={validacionPage}
                onPageChange={setValidacionPage}
              />

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setStep('archivo')}
                  className="px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors cursor-pointer"
                >
                  Cambiar Archivo
                </button>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleSolicitarImportar}
                    disabled={validacionResumen.validos === 0 || isImporting}
                    className="btn-primary px-5 py-2 text-xs font-bold rounded-xl shadow-xs inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                  >
                    <ArrowUpTrayIcon className="h-4 w-4" />
                    <span>
                      {validacionResumen.rechazados > 0
                        ? `Importar de todos modos (${validacionResumen.validos} válidos)`
                        : `Importar ${validacionResumen.validos} Producto(s)`}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ── PASO 3: LOG FINAL DE RESULTADO ── */}
          {step === 'resultado' && importResult && (
            <div className="space-y-5 animate-in fade-in duration-150">
              <KpiSummary
                items={[
                  {
                    label: 'Productos Creados',
                    value: resultadoResumen.creados,
                    tone: 'teal',
                    active: resultadoTab === 'creados',
                    onClick: () => {
                      setResultadoTab('creados')
                      setResultadoPage(1)
                    }
                  },
                  {
                    label: 'Rechazados (Omitidos)',
                    value: resultadoResumen.rechazados,
                    tone: 'danger',
                    active: resultadoTab === 'rechazados',
                    onClick: () => {
                      setResultadoTab('rechazados')
                      setResultadoPage(1)
                    }
                  },
                  {
                    label: 'Con Stock Inicial',
                    value: resultadoResumen.con_stock_inicial,
                    tone: 'default'
                  }
                ]}
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 p-1 bg-slate-200/70 dark:bg-slate-800/80 rounded-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setResultadoTab('creados')
                      setResultadoPage(1)
                    }}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${resultadoTab === 'creados'
                        ? 'bg-white dark:bg-slate-900 text-[#01a59c] shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                      }`}
                  >
                    Creados ({creadosList.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setResultadoTab('rechazados')
                      setResultadoPage(1)
                    }}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${resultadoTab === 'rechazados'
                        ? 'bg-white dark:bg-slate-900 text-rose-600 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                      }`}
                  >
                    Rechazados ({rechazadosResultList.length})
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopyLog(importResult, 'resultado')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  >
                    {copiedKey === 'resultado' ? (
                      <ClipboardDocumentCheckIcon className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <ClipboardDocumentIcon className="h-4 w-4" />
                    )}
                    <span>Copiar Log</span>
                  </button>

                  {importResult.rechazados?.length > 0 && (
                    <button
                      type="button"
                      onClick={() => exportarRechazadosExcel(importResult.rechazados)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 transition-colors cursor-pointer"
                    >
                      <ArrowDownTrayIcon className="h-4 w-4" />
                      <span>Descargar Rechazados (.xlsx)</span>
                    </button>
                  )}
                </div>
              </div>

              {resultadoTab === 'creados' ? (
                <>
                  <div className="table-container max-h-80 overflow-y-auto">
                    <table className="w-full text-xs">
                      <thead className="table-thead">
                        <tr>
                          <th className="px-3 py-2.5 text-left">Fila</th>
                          <th className="px-3 py-2.5 text-left">Código Generado</th>
                          <th className="px-3 py-2.5 text-left">Producto</th>
                          <th className="px-3 py-2.5 text-right">P. Venta</th>
                          <th className="px-3 py-2.5 text-right">Stock Inicial</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                        {creadosPaginados.map((c) => (
                          <tr key={c.id || `${c.fila}-${c.codigo}`}>
                            <td className="px-3 py-2 font-mono">{c.fila}</td>
                            <td className="px-3 py-2 font-mono font-bold text-[#01a59c]">{c.codigo}</td>
                            <td className="px-3 py-2 font-semibold text-slate-800 dark:text-slate-100">{c.nombre}</td>
                            <td className="px-3 py-2 text-right font-mono">{formatCurrency(Number(c.precio_venta || 0))}</td>
                            <td className="px-3 py-2 text-right font-mono">
                              {c.stock_inicial > 0 ? `+${c.stock_inicial} ${c.unidad_medida_id}` : '—'}
                            </td>
                          </tr>
                        ))}
                        {creadosList.length === 0 && (
                          <tr>
                            <td colSpan={5} className="px-3 py-6 text-center text-slate-400">
                              No se crearon productos.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  <PaginationBar
                    total={creadosList.length}
                    page={resultadoPage}
                    onPageChange={setResultadoPage}
                  />
                </>
              ) : (
                <>
                  <div className="table-container max-h-80 overflow-y-auto">
                    <table className="w-full text-xs">
                      <thead className="table-thead">
                        <tr>
                          <th className="px-3 py-2.5 text-left">Fila</th>
                          <th className="px-3 py-2.5 text-left">Producto</th>
                          <th className="px-3 py-2.5 text-left">Motivo de Rechazo</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                        {rechazadosResultPaginados.map((r, idx) => (
                          <tr key={`${r.fila}-${idx}`} className="bg-rose-50/40 dark:bg-rose-950/15">
                            <td className="px-3 py-2 font-mono font-bold">{r.fila}</td>
                            <td className="px-3 py-2 font-semibold text-slate-800 dark:text-slate-100">{r.nombre}</td>
                            <td className="px-3 py-2">
                              <ul className="space-y-0.5 text-[11px] text-rose-700 dark:text-rose-300 list-disc list-inside">
                                {(r.errores || []).map((err, eIdx) => (
                                  <li key={eIdx}>{err}</li>
                                ))}
                              </ul>
                            </td>
                          </tr>
                        ))}
                        {rechazadosResultList.length === 0 && (
                          <tr>
                            <td colSpan={3} className="px-3 py-6 text-center text-emerald-600">
                              Todos los productos del archivo se importaron sin rechazos.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  <PaginationBar
                    total={rechazadosResultList.length}
                    page={resultadoPage}
                    onPageChange={setResultadoPage}
                  />
                </>
              )}

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                <button
                  type="button"
                  onClick={resetState}
                  className="px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors cursor-pointer"
                >
                  Nueva Carga
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="btn-primary px-5 py-2 text-xs font-bold rounded-xl shadow-xs cursor-pointer"
                >
                  Volver al Catálogo
                </button>
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Modal centrado de confirmación antes de ejecutar importación */}
      <Modal
        isOpen={confirmModalOpen}
        onClose={() => {
          if (!isImporting) setConfirmModalOpen(false)
        }}
        variant="modal"
        title="Confirmar Carga Masiva de Productos"
        size="md"
        confirmText={isImporting ? 'Importando...' : 'Sí, importar válidos'}
        cancelText="Cancelar"
        isProcessing={isImporting}
        onConfirm={handleConfirmarImportar}
      >
        <div className="space-y-3 text-xs">
          <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
            Se crearán <strong>{validacionResumen.validos}</strong> producto(s) nuevo(s) con códigos autogenerados
            {validacionResumen.con_stock_inicial > 0
              ? ` y se registrará stock inicial en Kárdex para ${validacionResumen.con_stock_inicial} de ellos`
              : ''}
            {validacionResumen.con_stock_inicial > 0 && validacionResult?.almacen_resuelto?.nombre ? (
              <>
                {' '}en el almacén <strong>{validacionResult.almacen_resuelto.nombre}</strong>
              </>
            ) : null}
            .
          </p>
          {validacionResumen.rechazados > 0 && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-amber-800 dark:text-amber-200">
              <strong>{validacionResumen.rechazados}</strong> producto(s) rechazado(s) serán omitidos y quedarán detallados en el log final para su corrección.
            </div>
          )}
        </div>
      </Modal>
    </>
  )
}
