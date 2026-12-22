import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowPathRoundedSquareIcon,
  DocumentArrowDownIcon,
  LockClosedIcon,
} from '@heroicons/react/24/outline'
import PageHeader from '../../../components/ui/PageHeader.jsx'
import { RefreshButton, ToolbarActionButton } from '../../../components/ui/ActionButtons.jsx'
import { DataTable } from '../../../components/ui/DataTable.jsx'
import KpiSummary from '../../../components/ui/KpiSummary.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import { ModalConfirmacion } from '../../../components/ui/ModalConfirmacion.jsx'
import { usePermission } from '../../../hooks/usePermission.js'
import { useRefresh } from '../../../hooks/useRefresh.js'
import { formatCurrency } from '../../../utils/exportExcel.js'
import { formatearFechaHora } from '../../../utils/Operaciones.js'
import { toast } from '../../../utils/toast.js'
import kardexTributarioController from '../controllers/kardexTributarioController.js'

const METODO_OPTIONS = [
  { value: 'PROMEDIO_PONDERADO', label: 'Promedio Ponderado' },
  { value: 'PEPS', label: 'PEPS (FIFO)' },
]

export default function KardexTributario() {
  const { hasPermission } = usePermission()
  const canRecalcular = hasPermission('kardex.recalcular')
  const canConfigurarMetodo = hasPermission('kardex.configurar_metodo')
  const canCerrarPeriodo = hasPermission('kardex.cerrar_periodo')
  const canExportarSunat = hasPermission('kardex.exportar_sunat')

  const now = new Date()
  const [activeTab, setActiveTab] = useState('asientos') // 'asientos' | 'excepciones' | 'conciliacion' | 'periodos'
  const [almacenes, setAlmacenes] = useState([])
  const [almacenId, setAlmacenId] = useState('')
  const [fechaDesde, setFechaDesde] = useState('')
  const [fechaHasta, setFechaHasta] = useState('')
  const [anio, setAnio] = useState(now.getFullYear())
  const [mes, setMes] = useState(now.getMonth() + 1)
  const [metodo, setMetodo] = useState('PROMEDIO_PONDERADO')

  const [movimientos, setMovimientos] = useState([])
  const [excepciones, setExcepciones] = useState([])
  const [conciliacion, setConciliacion] = useState([])
  const [periodos, setPeriodos] = useState([])
  const [loading, setLoading] = useState(false)
  const [busyAction, setBusyAction] = useState(false)
  const [confirmCerrarOpen, setConfirmCerrarOpen] = useState(false)

  useEffect(() => {
    let active = true
    kardexTributarioController.getAlmacenes().then((res) => {
      if (active && res.success) setAlmacenes(res.data || [])
    })
    return () => {
      active = false
    }
  }, [])

  const cargarDatos = useCallback(async () => {
    setLoading(true)
    const [resMov, resExc, resConc, resPer] = await Promise.all([
      kardexTributarioController.getKardexTributario({
        almacen_id: almacenId || undefined,
        fecha_desde: fechaDesde || undefined,
        fecha_hasta: fechaHasta || undefined,
      }),
      kardexTributarioController.getExcepcionesTributarias(),
      kardexTributarioController.getConciliacionTributaria({
        almacen_id: almacenId || undefined,
      }),
      kardexTributarioController.getPeriodosTributarios(),
    ])

    if (resMov.success) setMovimientos(resMov.data)
    else toast.error('Kárdex Tributario', resMov.message)

    if (resExc.success) setExcepciones(resExc.data)
    if (resConc.success) setConciliacion(resConc.data)
    if (resPer.success) setPeriodos(resPer.data)
    setLoading(false)
  }, [almacenId, fechaDesde, fechaHasta])

  useEffect(() => {
    cargarDatos()
  }, [cargarDatos])

  const { isLoading, handleRefresh } = useRefresh(cargarDatos, loading)

  const handleProcesarOutbox = useCallback(async () => {
    setBusyAction(true)
    const res = await kardexTributarioController.procesarOutboxTributario({ limite: 200 })
    setBusyAction(false)
    if (res.success) {
      toast.success('Outbox procesado correctamente')
      cargarDatos()
    } else {
      toast.error('Error al procesar Outbox', res.message)
    }
  }, [cargarDatos])

  const handleReprocesarExcepcion = useCallback(
    async (outboxId) => {
      setBusyAction(true)
      const res = await kardexTributarioController.reprocesarExcepcionTributaria(outboxId)
      setBusyAction(false)
      if (res.success) {
        toast.success('Evento reencolado y procesado')
        cargarDatos()
      } else {
        toast.error('No se pudo reprocesar', res.message)
      }
    },
    [cargarDatos]
  )

  const handleExportarPle = useCallback(async () => {
    setBusyAction(true)
    const res = await kardexTributarioController.exportarPle131({
      ejercicio_anio: Number(anio),
      periodo_mes: Number(mes),
      almacen_id: almacenId || undefined,
    })
    setBusyAction(false)
    if (res.success) toast.success(`Archivo ${res.fileName} descargado`)
    else toast.error('Error al exportar PLE 13.1', res.message)
  }, [anio, mes, almacenId])

  const handleConfigurarMetodo = async () => {
    setBusyAction(true)
    const res = await kardexTributarioController.configurarMetodoTributario({
      ejercicio_anio: Number(anio),
      metodo_valuacion: metodo,
    })
    setBusyAction(false)
    if (res.success) {
      toast.success(`Método ${metodo} configurado para ${anio}`)
      cargarDatos()
    } else {
      toast.error('Error al configurar método', res.message)
    }
  }

  const handleConfirmCerrarPeriodo = async () => {
    setBusyAction(true)
    const res = await kardexTributarioController.cerrarPeriodoTributario({
      ejercicio_anio: Number(anio),
      periodo_mes: Number(mes),
    })
    setBusyAction(false)
    setConfirmCerrarOpen(false)
    if (res.success) {
      toast.success(`Periodo ${anio}-${String(mes).padStart(2, '0')} cerrado`)
      cargarDatos()
    } else {
      toast.error('Error al cerrar periodo', res.message)
    }
  }

  const almacenOptions = useMemo(
    () => almacenes.map((a) => ({ value: a.id, label: a.nombre })),
    [almacenes]
  )

  const asientosColumns = useMemo(
    () => [
      {
        accessorKey: 'fecha_documento',
        header: 'Fecha',
        cell: ({ getValue }) => formatearFechaHora(getValue()),
      },
      {
        accessorKey: 'producto_nombre',
        header: 'Producto',
        cell: ({ row }) => row.original.producto_nombre || row.original.producto_id,
      },
      {
        id: 'comprobante',
        header: 'Comprobante',
        cell: ({ row }) =>
          `${row.original.tipo_comprobante_id || ''} ${row.original.serie_documento || ''}-${row.original.numero_documento || ''}`,
      },
      { accessorKey: 'codigo_operacion_sunat', header: 'Op. SUNAT' },
      {
        accessorKey: 'tipo_mov',
        header: 'Mov.',
        cell: ({ getValue }) => (
          <span className={Number(getValue()) === 1 ? 'badge-green' : 'badge-red'}>
            {Number(getValue()) === 1 ? 'Entrada' : 'Salida'}
          </span>
        ),
      },
      {
        accessorKey: 'cantidad_base',
        header: 'Cant. Base',
        cell: ({ getValue }) => Number(getValue() || 0).toFixed(2),
      },
      {
        accessorKey: 'costo_unitario_base',
        header: 'Costo Unit.',
        cell: ({ getValue }) => formatCurrency(getValue() || 0),
      },
      {
        accessorKey: 'costo_total',
        header: 'Costo Total',
        cell: ({ getValue }) => formatCurrency(getValue() || 0),
      },
      {
        accessorKey: 'saldo_fisico_tributario',
        header: 'Saldo Físico',
        cell: ({ getValue }) => Number(getValue() || 0).toFixed(2),
      },
      {
        accessorKey: 'saldo_costo_total',
        header: 'Saldo Valorizado',
        cell: ({ getValue }) => formatCurrency(getValue() || 0),
      },
    ],
    []
  )

  const excepcionesColumns = useMemo(
    () => [
      {
        id: 'fecha_documento',
        header: 'Fecha Doc.',
        cell: ({ row }) => formatearFechaHora(row.original.outbox?.fecha_documento),
      },
      {
        id: 'documento',
        header: 'Comprobante / Concepto',
        cell: ({ row }) => {
          const p = row.original.outbox?.payload_jsonb || {}
          return p.concepto || `${p.tipo_comprobante_id || ''} ${p.serie_documento || ''}-${p.numero_documento || ''}`
        },
      },
      {
        id: 'tipo_origen',
        header: 'Origen',
        cell: ({ row }) => row.original.outbox?.tipo_origen || '-',
      },
      {
        id: 'producto',
        header: 'Producto',
        cell: ({ row }) => {
          const cod = row.original.producto_codigo
          const nom = row.original.producto_nombre || row.original.outbox?.producto_id
          return cod ? `${cod} - ${nom}` : nom
        },
      },
      {
        id: 'cantidad',
        header: 'Cant. Base',
        cell: ({ row }) => {
          const raw = Number(row.original.outbox?.payload_jsonb?.cantidad_base || 0)
          return (raw / 1000000).toFixed(2)
        },
      },
      {
        id: 'intentos',
        header: 'Intentos',
        cell: ({ row }) => row.original.outbox?.intentos ?? 0,
      },
      {
        id: 'ultimo_error',
        header: 'Motivo / Error Contable',
        cell: ({ row }) => (
          <span className="text-rose-600 dark:text-rose-400 font-medium">
            {row.original.outbox?.ultimo_error || '-'}
          </span>
        ),
      },
      {
        id: 'acciones',
        header: 'Acción',
        cell: ({ row }) =>
          canRecalcular && row.original.outbox?.id ? (
            <ToolbarActionButton
              icon={ArrowPathRoundedSquareIcon}
              label="Reprocesar"
              size="sm"
              disabled={busyAction || isLoading}
              onClick={() => handleReprocesarExcepcion(row.original.outbox.id)}
            />
          ) : null,
      },
    ],
    [canRecalcular, busyAction, isLoading, handleReprocesarExcepcion]
  )

  const conciliacionColumns = useMemo(
    () => [
      { accessorKey: 'codigo', header: 'Código' },
      { accessorKey: 'producto_nombre', header: 'Producto' },
      { accessorKey: 'almacen_nombre', header: 'Almacén' },
      {
        accessorKey: 'stock_fisico_operativo',
        header: 'Físico (Operativo)',
        cell: ({ getValue }) => Number(getValue() || 0).toFixed(2),
      },
      {
        accessorKey: 'saldo_fisico_tributario',
        header: 'Tributario (13.1)',
        cell: ({ getValue }) => Number(getValue() || 0).toFixed(2),
      },
      {
        accessorKey: 'diferencia',
        header: 'Brecha',
        cell: ({ getValue }) => {
          const val = Number(getValue() || 0)
          return (
            <span className={val !== 0 ? 'text-amber-600 dark:text-amber-400 font-bold' : 'text-emerald-600'}>
              {val.toFixed(2)}
            </span>
          )
        },
      },
    ],
    []
  )

  const periodosColumns = useMemo(
    () => [
      { accessorKey: 'ejercicio_anio', header: 'Año' },
      { accessorKey: 'periodo_mes', header: 'Mes' },
      { accessorKey: 'metodo_valuacion', header: 'Método' },
      {
        accessorKey: 'estado',
        header: 'Estado',
        cell: ({ getValue }) => (
          <span className={getValue() === 'CERRADO' ? 'badge-yellow' : 'badge-green'}>{getValue()}</span>
        ),
      },
      {
        accessorKey: 'created_at',
        header: 'Registro',
        cell: ({ getValue }) => (getValue() ? formatearFechaHora(getValue()) : '-'),
      },
    ],
    []
  )

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="Kárdex Tributario 13.1"
        actions={
          <>
            <RefreshButton onClick={handleRefresh} loading={isLoading} title="Actualizar Kárdex Tributario" />
            {canRecalcular && (
              <ToolbarActionButton
                icon={ArrowPathRoundedSquareIcon}
                onClick={handleProcesarOutbox}
                disabled={isLoading || busyAction}
                label="Procesar Outbox"
              />
            )}
            {canExportarSunat && (
              <ToolbarActionButton
                icon={DocumentArrowDownIcon}
                onClick={handleExportarPle}
                disabled={isLoading || busyAction}
                label="Exportar PLE 13.1"
              />
            )}
          </>
        }
      />

      <KpiSummary
        items={[
          {
            label: 'Asientos 13.1',
            value: movimientos.length,
            tone: 'default',
            onClick: () => setActiveTab('asientos'),
            active: activeTab === 'asientos',
          },
          {
            label: 'Excepciones Outbox',
            value: excepciones.length,
            sub: excepciones.length > 0 ? 'requieren sustento' : 'sin errores',
            tone: excepciones.length > 0 ? 'danger' : 'muted',
            onClick: () => setActiveTab('excepciones'),
            active: activeTab === 'excepciones',
          },
          {
            label: 'Conciliación',
            value: conciliacion.length,
            sub: 'físico vs SUNAT',
            tone: 'muted',
            onClick: () => setActiveTab('conciliacion'),
            active: activeTab === 'conciliacion',
          },
          {
            label: 'Periodos Fiscales',
            value: periodos.length,
            tone: 'teal',
            onClick: () => setActiveTab('periodos'),
            active: activeTab === 'periodos',
          },
        ]}
      />

      {/* Filtros y configuración tributaria */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-56">
          <SearchableSelect
            label="Almacén"
            options={almacenOptions}
            value={almacenId}
            onChange={(val) => setAlmacenId(val || '')}
            emptyOptionLabel="Todos los almacenes"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Desde</label>
          <input
            type="date"
            value={fechaDesde}
            onChange={(e) => setFechaDesde(e.target.value)}
            className="input-field w-40"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Hasta</label>
          <input
            type="date"
            value={fechaHasta}
            onChange={(e) => setFechaHasta(e.target.value)}
            className="input-field w-40"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Año PLE</label>
          <input
            type="number"
            value={anio}
            onChange={(e) => setAnio(e.target.value)}
            className="input-field w-24"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Mes PLE</label>
          <input
            type="number"
            min={1}
            max={12}
            value={mes}
            onChange={(e) => setMes(e.target.value)}
            className="input-field w-20"
          />
        </div>
        {activeTab === 'periodos' && canConfigurarMetodo && (
          <>
            <div className="w-52">
              <SearchableSelect
                label="Método Valuación"
                options={METODO_OPTIONS}
                value={metodo}
                onChange={(val) => val && setMetodo(val)}
                allowEmpty={false}
              />
            </div>
            <ToolbarActionButton
              label="Guardar Método"
              size="md"
              disabled={busyAction || isLoading}
              onClick={handleConfigurarMetodo}
            />
          </>
        )}
        {activeTab === 'periodos' && canCerrarPeriodo && (
          <ToolbarActionButton
            variant="danger"
            icon={LockClosedIcon}
            label="Cerrar Periodo"
            size="md"
            disabled={busyAction || isLoading}
            onClick={() => setConfirmCerrarOpen(true)}
          />
        )}
      </div>

      {activeTab === 'asientos' && (
        <DataTable data={movimientos} columns={asientosColumns} pagination={true} loading={isLoading} />
      )}
      {activeTab === 'excepciones' && (
        <DataTable data={excepciones} columns={excepcionesColumns} pagination={true} loading={isLoading} />
      )}
      {activeTab === 'conciliacion' && (
        <DataTable data={conciliacion} columns={conciliacionColumns} pagination={true} loading={isLoading} />
      )}
      {activeTab === 'periodos' && (
        <DataTable data={periodos} columns={periodosColumns} pagination={true} loading={isLoading} />
      )}

      <ModalConfirmacion
        isOpen={confirmCerrarOpen}
        onClose={() => setConfirmCerrarOpen(false)}
        onConfirm={handleConfirmCerrarPeriodo}
        title="¿Cerrar periodo tributario?"
        message={`Se cerrará el periodo ${anio}-${String(mes).padStart(2, '0')} y se bloquearán nuevos asientos retroactivos.`}
        confirmText="Cerrar Periodo"
        variant="warning"
        isLoading={busyAction}
      />
    </div>
  )
}
