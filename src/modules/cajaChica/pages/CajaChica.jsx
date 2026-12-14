import { useEffect, useState, useCallback, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  LockClosedIcon,
  PlusIcon,
  PrinterIcon
} from '@heroicons/react/24/outline'
import PageHeader from '../../../components/ui/PageHeader.jsx'
import { DataTable } from '../../../components/ui/DataTable.jsx'
import KpiSummary from '../../../components/ui/KpiSummary.jsx'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import { useRefresh } from '../../../hooks/useRefresh.js'
import { usePermission } from '../../../hooks/usePermission.js'
import {
  ActionCell,
  DeleteRowButton,
  DuplicateRowButton,
  EditRowButton,
  ExportExcelButton,
  PayRowButton,
  RefreshButton,
  ViewRowButton
} from '../../../components/ui/ActionButtons.jsx'
import { getTodayStr, toDateStr } from '../../../components/ui/DateRangeFilter.jsx'
import EgresoModal from '../components/EgresoModal.jsx'
import IngresoModal from '../components/IngresoModal.jsx'
import CierreSesionModal from '../components/CierreSesionModal.jsx'
import ValesModal from '../components/ValesModal.jsx'
import RendirValeModal from '../components/RendirValeModal.jsx'
import { cajaChicaController } from '../controllers/cajaChicaController.js'
import { imprimirHojaRendicion } from '../utils/rendicionPrint.js'
import { exportToExcel } from '../../../utils/exportExcel.js'
import { toast } from '../../../utils/toast.js'

const getInicioMesStr = () => {
  const hoy = new Date()
  return toDateStr(new Date(hoy.getFullYear(), hoy.getMonth(), 1))
}

const REVISION_OPTIONS = [
  { value: 'PENDIENTE_REVISION', label: 'PENDIENTE_REVISION' },
  { value: 'REVISADO', label: 'REVISADO' },
  { value: 'OBSERVADO', label: 'OBSERVADO (Con nota)' }
]

export default function CajaChica() {
  const { hasPermission } = usePermission()
  const canAdmin = hasPermission('caja_chica.administrar')
  const canAperturar = hasPermission('caja_chica.aperturar')
  const canGastar = hasPermission('caja_chica.gastar')
  const canReembolsar = hasPermission('caja_chica.reembolsar')
  const canCerrar = hasPermission('caja_chica.cerrar')
  const canAnular = hasPermission('caja_chica.anular')
  const canVerTotales = hasPermission('caja_chica.ver_totales_cierre') || canAdmin
  const canEnviarCompras = hasPermission('listcompras.crear')

  const [tab, setTab] = useState('movimientos')
  const [cajasOperativas, setCajasOperativas] = useState([])
  const [sesiones, setSesiones] = useState([])
  const [auditoria, setAuditoria] = useState([])
  const [detalle, setDetalle] = useState(null)
  const [loading, setLoading] = useState(false)

  const [fechaInicio, setFechaInicio] = useState(getInicioMesStr)
  const [fechaFin, setFechaFin] = useState(getTodayStr)
  const [isAperturando, setIsAperturando] = useState(false)
  const [cajaAperturaId, setCajaAperturaId] = useState('')

  const [movModalModo, setMovModalModo] = useState(null)
  const [isCierreOpen, setIsCierreOpen] = useState(false)
  const [isValeOpen, setIsValeOpen] = useState(false)
  const [rendirValeTarget, setRendirValeTarget] = useState(null)
  const [anularValeTarget, setAnularValeTarget] = useState(null)
  const [anularTarget, setAnularTarget] = useState(null)
  const [motivoAnulacion, setMotivoAnulacion] = useState('')
  const [anulando, setAnulando] = useState(false)

  const [revisionTarget, setRevisionTarget] = useState(null)
  const [estadoRevision, setEstadoRevision] = useState('REVISADO')
  const [notaRevision, setNotaRevision] = useState('')
  const [revisando, setRevisando] = useState(false)
  const [sustentoTarget, setSustentoTarget] = useState(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    const [resCajas, resSesiones, resAud] = await Promise.all([
      cajaChicaController.listarCajas({ solo_operativas: true }),
      cajaChicaController.listarSesiones({ fecha_desde: fechaInicio || undefined, fecha_hasta: fechaFin || undefined }),
      cajaChicaController.listarAuditoria({ fecha_desde: fechaInicio || undefined, fecha_hasta: fechaFin || undefined })
    ])

    const cajasList = resCajas.success ? resCajas.data || [] : []
    const sesList = resSesiones.success ? resSesiones.data || [] : []
    if (resCajas.success) setCajasOperativas(cajasList)
    if (resSesiones.success) setSesiones(sesList)
    if (resAud.success) setAuditoria(resAud.data || [])

    const cajaAbierta = cajasList.find((c) => Boolean(c.sesion_abierta))
    const sesionIdActiva = cajaAbierta?.sesion_abierta?.id || sesList.find((s) => s.estado === 'ABIERTA')?.id || null
    if (sesionIdActiva) {
      const resDet = await cajaChicaController.obtenerDetalleSesion(sesionIdActiva)
      if (resDet.success) setDetalle(resDet.data)
      else setDetalle(null)
    } else {
      setDetalle(null)
    }
    setLoading(false)
  }, [fechaInicio, fechaFin])

  useEffect(() => {
    loadData()
  }, [loadData])

  const { isLoading, handleRefresh } = useRefresh(loadData, loading)

  useEffect(() => {
    if (cajasOperativas.length > 0 && !cajasOperativas.some((c) => c.id === cajaAperturaId)) {
      setCajaAperturaId(cajasOperativas[0].id)
    }
  }, [cajasOperativas, cajaAperturaId])

  const cajaActiva = useMemo(
    () => cajasOperativas.find((c) => Boolean(c.sesion_abierta)) || null,
    [cajasOperativas]
  )
  const sesionActivaId = useMemo(
    () => cajaActiva?.sesion_abierta?.id || sesiones.find((s) => s.estado === 'ABIERTA')?.id || null,
    [cajaActiva, sesiones]
  )
  const sesion = detalle?.sesion || cajaActiva?.sesion_abierta || null
  const tieneSesionAbierta = Boolean(sesionActivaId)
  const hayFormularioAbierto = Boolean(movModalModo || isCierreOpen || isValeOpen || rendirValeTarget)

  const abrirFormulario = useCallback((tipo, payload = null) => {
    setMovModalModo(null)
    setIsCierreOpen(false)
    setIsValeOpen(false)
    setRendirValeTarget(null)
    if (tipo === 'EGRESO' || tipo === 'INGRESO') setMovModalModo(tipo)
    else if (tipo === 'CIERRE') setIsCierreOpen(true)
    else if (tipo === 'VALE') setIsValeOpen(true)
    else if (tipo === 'RENDIR_VALE') setRendirValeTarget(payload)
  }, [])

  const cajaParaAperturar = useMemo(
    () => cajasOperativas.find((c) => c.id === cajaAperturaId) || cajasOperativas[0] || null,
    [cajasOperativas, cajaAperturaId]
  )

  const cajaAperturaOptions = useMemo(
    () =>
      cajasOperativas.map((c) => ({
        value: c.id,
        label: `${c.identificador_caja} · ${c.nombre}`,
        sublabel: `Saldo: ${c.moneda_id === 'USD' ? 'US$' : 'S/'} ${Number(c.monto_actual || 0).toFixed(2)}`
      })),
    [cajasOperativas]
  )

  const movimientos = detalle?.movimientos || []
  const vales = detalle?.vales || []
  const arqueos = detalle?.arqueos || []
  const totales = detalle?.totales || []
  const valesPendientes = Number(detalle?.monto_vales_pendientes || 0)
  const puedeVerTotalesEfectivo = detalle?.puede_ver_totales_cierre ?? canVerTotales
  const monedaCaja = String(cajaActiva?.moneda_id || 'PEN').toUpperCase()
  const simboloMoneda = monedaCaja === 'USD' ? 'US$' : 'S/'
  const saldoActual = sesion
    ? Number(sesion.monto_inicial || 0) + Number(sesion.monto_reembolsado || 0) - Number(sesion.monto_gastado || 0)
    : 0

  const handleAperturar = async (caja) => {
    if (!caja || isAperturando) return
    setIsAperturando(true)
    try {
      const res = await cajaChicaController.aperturarSesion(caja.id, {
        observacion: 'Apertura operativa de sesión'
      })
      if (res.success) {
        toast.success('Sesión aperturada', `Se abrió sesión para ${caja.nombre}.`)
        await loadData()
      } else {
        toast.error('No se pudo aperturar', res.message)
      }
    } finally {
      setIsAperturando(false)
    }
  }

  const handleConfirmAnular = async () => {
    if (!motivoAnulacion.trim()) {
      toast.error('Motivo requerido', 'Ingrese el motivo de anulación.')
      return
    }
    setAnulando(true)
    const res = anularValeTarget
      ? await cajaChicaController.anularVale(anularValeTarget.id, { motivo: motivoAnulacion.trim() })
      : await cajaChicaController.anularMovimiento(anularTarget.id, { motivo: motivoAnulacion.trim() })
    setAnulando(false)
    if (res.success) {
      toast.success('Anulación completada', 'Los saldos fueron actualizados.')
      setAnularTarget(null)
      setAnularValeTarget(null)
      setMotivoAnulacion('')
      await loadData()
    } else {
      toast.error('Error al anular', res.message)
    }
  }

  const handleGuardarRevision = async () => {
    if (!revisionTarget) return
    if (estadoRevision === 'OBSERVADO' && !notaRevision.trim()) {
      toast.error('Nota requerida', 'Ingrese la nota de observación.')
      return
    }
    setRevisando(true)
    const res = await cajaChicaController.revisarMovimiento(revisionTarget.id, {
      estado_revision: estadoRevision,
      nota_revision: notaRevision.trim() || null
    })
    setRevisando(false)
    if (res.success) {
      toast.success('Revisión actualizada', `Marcado como ${estadoRevision}.`)
      setRevisionTarget(null)
      await loadData()
    } else {
      toast.error('Error al revisar', res.message)
    }
  }

  const handleEnviarCompras = useCallback(async (m) => {
    const res = await cajaChicaController.enviarACompras(m.id)
    if (res.success) {
      toast.success('Enviado a Compras', 'Se generó el registro en Compras sin duplicar egreso de caja.')
      await loadData()
    } else {
      toast.error('No se pudo enviar a Compras', res.message)
    }
  }, [loadData])

  const handleImprimirRendicion = async (formato) => {
    if (!sesionActivaId) return
    const res = await cajaChicaController.obtenerHojaRendicion(sesionActivaId)
    if (!res.success || !res.data) {
      toast.error('Error al generar rendición', res.message)
      return
    }
    imprimirHojaRendicion(res.data, formato)
  }

  const handleExportExcel = () => {
    const rows = movimientos.map((m) => ({
      Fecha: m.fecha_comprobante || (m.created_at ? new Date(m.created_at).toLocaleDateString('es-PE') : '-'),
      Tipo: m.tipo_movimiento,
      Categoría: m.categoria_nombre || '-',
      Área: m.area_destino || '-',
      Concepto: m.concepto,
      Proveedor: m.proveedor_nombre || '-',
      RUC: m.proveedor_ruc || '-',
      Comprobante: m.serie && m.correlativo ? `${m.tipo_comprobante_id || ''} ${m.serie}-${m.correlativo}` : '-',
      Subtotal: Number(m.subtotal || 0).toFixed(2),
      IGV: Number(m.igv || 0).toFixed(2),
      Total: Number(m.total || 0).toFixed(2),
      Revisión: m.estado_revision || '-',
      Estado: m.estado
    }))
    exportToExcel(rows, `CajaChica_${getTodayStr()}`, 'Movimientos')
  }

  const movimientosColumns = useMemo(
    () => [
      {
        id: 'acciones',
        header: 'Acciones',
        enableColumnFilter: false,
        enableSorting: false,
        cell: ({ row }) => {
          const m = row.original
          return (
            <ActionCell>
              {(m.foto_comprobante || m.archivo_pdf) && (
                <ViewRowButton
                  onClick={() => setSustentoTarget(m)}
                  title="Ver sustento digital"
                />
              )}
              {canAdmin && m.tipo_movimiento === 'EGRESO' && m.estado !== 'ANULADO' && (
                <EditRowButton
                  onClick={() => {
                    setRevisionTarget(m)
                    setEstadoRevision(m.estado_revision || 'REVISADO')
                    setNotaRevision(m.nota_revision || '')
                  }}
                  title="Revisar movimiento"
                />
              )}
              {canEnviarCompras &&
                m.tipo_movimiento === 'EGRESO' &&
                m.estado !== 'ANULADO' &&
                !m.compra_id &&
                (m.tipo_comprobante_id === '01' || m.tipo_comprobante_id === '03') && (
                  <DuplicateRowButton
                    onClick={() => handleEnviarCompras(m)}
                    title="Enviar a Compras"
                  />
                )}
              {canAnular && m.estado === 'APROBADO' && !m.comprobante_id && (
                <DeleteRowButton
                  onClick={() => setAnularTarget(m)}
                  title="Anular movimiento"
                />
              )}
            </ActionCell>
          )
        }
      },
      {
        id: 'fecha',
        header: 'Fecha',
        accessorFn: (m) => m.fecha_comprobante || (m.created_at ? new Date(m.created_at).toLocaleDateString('es-PE') : '-'),
        cell: ({ getValue }) => <span className="font-mono whitespace-nowrap text-xs">{getValue()}</span>
      },
      {
        accessorKey: 'tipo_movimiento',
        header: 'Tipo',
        cell: ({ getValue }) => <span className="font-bold text-xs">{getValue()}</span>
      },
      {
        id: 'categoria',
        header: 'Categoría / Área',
        accessorFn: (m) => [m.categoria_nombre, m.area_destino].filter(Boolean).join(' '),
        cell: ({ row }) => {
          const m = row.original
          return (
            <div className="text-xs">
              <div>{m.categoria_nombre || '-'}</div>
              {m.area_destino && <div className="text-[11px] text-slate-400">{m.area_destino}</div>}
            </div>
          )
        }
      },
      {
        id: 'concepto',
        header: 'Concepto / Comprobante',
        accessorFn: (m) =>
          [m.concepto, m.proveedor_nombre, m.serie && m.correlativo ? `${m.serie}-${m.correlativo}` : '']
            .filter(Boolean)
            .join(' '),
        cell: ({ row }) => {
          const m = row.original
          return (
            <div className="text-xs">
              <div className="font-semibold text-slate-800 dark:text-slate-100">{m.concepto}</div>
              {(m.proveedor_nombre || m.serie) && (
                <div className="text-[11px] text-slate-500">
                  {m.proveedor_nombre || ''} {m.serie && m.correlativo ? `· ${m.serie}-${m.correlativo}` : ''}
                </div>
              )}
            </div>
          )
        }
      },
      {
        accessorKey: 'total',
        header: 'Monto',
        enableColumnFilter: false,
        meta: {
          headerClassName: 'text-right',
          cellClassName: 'text-right font-mono font-bold whitespace-nowrap text-xs'
        },
        cell: ({ row }) => `${simboloMoneda} ${Number(row.original.total || 0).toFixed(2)}`
      },
      {
        id: 'estado',
        header: 'Revisión / Estado',
        enableColumnFilter: false,
        meta: {
          headerClassName: 'text-center',
          cellClassName: 'text-center'
        },
        cell: ({ row }) => {
          const m = row.original
          return (
            <div className="space-y-0.5">
              <div className="text-[10px] font-bold">{m.estado}</div>
              {m.tipo_movimiento === 'EGRESO' && m.estado !== 'ANULADO' && (
                <div
                  className={`text-[10px] font-semibold ${
                    m.estado_revision === 'REVISADO'
                      ? 'text-emerald-600'
                      : m.estado_revision === 'OBSERVADO'
                        ? 'text-amber-600'
                        : 'text-slate-400'
                  }`}
                >
                  {m.estado_revision || 'PENDIENTE_REVISION'}
                </div>
              )}
            </div>
          )
        }
      }
    ],
    [simboloMoneda, canAdmin, canEnviarCompras, canAnular, handleEnviarCompras]
  )

  const valesColumns = useMemo(
    () => [
      {
        id: 'acciones',
        header: 'Acciones',
        enableColumnFilter: false,
        enableSorting: false,
        cell: ({ row }) => {
          const v = row.original
          return (
            <ActionCell>
              {v.estado === 'ENTREGADO' && canGastar && (
                <PayRowButton
                  onClick={() => abrirFormulario('RENDIR_VALE', v)}
                  title="Rendir vale provisional"
                />
              )}
              {v.estado === 'ENTREGADO' && canAnular && (
                <DeleteRowButton
                  onClick={() => setAnularValeTarget(v)}
                  title="Anular vale provisional"
                />
              )}
            </ActionCell>
          )
        }
      },
      {
        accessorKey: 'correlativo',
        header: 'Correlativo',
        cell: ({ getValue }) => <span className="font-mono font-bold text-xs">{getValue()}</span>
      },
      {
        accessorKey: 'beneficiario_nombre',
        header: 'Beneficiario',
        cell: ({ getValue }) => <span className="text-xs">{getValue()}</span>
      },
      {
        accessorKey: 'concepto',
        header: 'Concepto',
        cell: ({ getValue }) => <span className="text-xs">{getValue()}</span>
      },
      {
        accessorKey: 'fecha_limite',
        header: 'Límite',
        cell: ({ getValue }) => <span className="font-mono text-xs">{getValue()}</span>
      },
      {
        accessorKey: 'monto_entregado',
        header: 'Entregado',
        enableColumnFilter: false,
        meta: {
          headerClassName: 'text-right',
          cellClassName: 'text-right font-mono font-bold whitespace-nowrap text-xs'
        },
        cell: ({ row }) => `${simboloMoneda} ${Number(row.original.monto_entregado || 0).toFixed(2)}`
      },
      {
        accessorKey: 'estado',
        header: 'Estado',
        enableColumnFilter: false,
        meta: {
          headerClassName: 'text-center',
          cellClassName: 'text-center font-bold text-xs'
        }
      }
    ],
    [simboloMoneda, canGastar, canAnular, abrirFormulario]
  )

  const sesionesColumns = useMemo(
    () => [
      { accessorKey: 'caja_nombre', header: 'Caja Chica' },
      { accessorKey: 'usuario_nombre', header: 'Responsable' },
      {
        accessorKey: 'fecha_apertura',
        header: 'Apertura',
        cell: ({ getValue }) => (getValue() ? new Date(getValue()).toLocaleString('es-PE') : '-')
      },
      {
        accessorKey: 'monto_gastado',
        header: 'Gastado',
        cell: ({ getValue }) => <span className="font-mono font-bold">S/ {Number(getValue() || 0).toFixed(2)}</span>
      },
      {
        accessorKey: 'monto_reembolsado',
        header: 'Repuesto',
        cell: ({ getValue }) => <span className="font-mono">S/ {Number(getValue() || 0).toFixed(2)}</span>
      },
      {
        accessorKey: 'estado',
        header: 'Estado',
        cell: ({ getValue }) => (
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
              getValue() === 'ABIERTA'
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            {getValue()}
          </span>
        )
      }
    ],
    []
  )

  const audColumns = useMemo(
    () => [
      {
        accessorKey: 'created_at',
        header: 'Fecha',
        cell: ({ getValue }) => (getValue() ? new Date(getValue()).toLocaleString('es-PE') : '-')
      },
      { accessorKey: 'accion', header: 'Acción' },
      { accessorKey: 'usuario_nombre', header: 'Usuario' },
      {
        accessorKey: 'saldo_anterior',
        header: 'Saldo Ant.',
        cell: ({ getValue }) => <span className="font-mono">S/ {Number(getValue() || 0).toFixed(2)}</span>
      },
      {
        accessorKey: 'monto_afectado',
        header: 'Operado',
        cell: ({ getValue }) => <span className="font-mono font-bold">S/ {Number(getValue() || 0).toFixed(2)}</span>
      },
      {
        accessorKey: 'saldo_nuevo',
        header: 'Saldo Nuevo',
        cell: ({ getValue }) => <span className="font-mono">S/ {Number(getValue() || 0).toFixed(2)}</span>
      },
      { accessorKey: 'motivo', header: 'Motivo' }
    ],
    []
  )

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title={
          tieneSesionAbierta && sesion
            ? `Caja Chica · ${sesion.caja_nombre || cajaActiva?.nombre || 'Sesión Activa'}`
            : 'Caja Chica (Operación Diaria)'
        }
        subtitle={
          tieneSesionAbierta && sesion
            ? `${cajaActiva?.identificador_caja || ''} · Responsable: ${sesion.usuario_nombre || '-'} · Sesión ABIERTA`
            : 'Control de sesiones, gastos menores, vales a rendir y arqueo de caja chica'
        }
        dateRange={
          tieneSesionAbierta && !hayFormularioAbierto
            ? {
                from: fechaInicio,
                to: fechaFin,
                onChange: ({ from, to }) => {
                  setFechaInicio(from)
                  setFechaFin(to)
                }
              }
            : undefined
        }
        actions={
          <>
            <RefreshButton onClick={handleRefresh} loading={isLoading} title="Actualizar caja chica" />
            {tieneSesionAbierta && !hayFormularioAbierto && (
              <>
                {canGastar && (
                  <>
                    <button
                      type="button"
                      onClick={() => abrirFormulario('EGRESO')}
                      className="px-3 py-2 rounded-xl text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                    >
                      + Gasto
                    </button>
                    <button
                      type="button"
                      onClick={() => abrirFormulario('VALE')}
                      className="px-3 py-2 rounded-xl text-xs font-bold bg-amber-600 text-white hover:bg-amber-700 cursor-pointer"
                    >
                      + Vale
                    </button>
                  </>
                )}
                {canReembolsar && (
                  <button
                    type="button"
                    onClick={() => abrirFormulario('INGRESO')}
                    className="px-3 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    + Reposición
                  </button>
                )}
                <ExportExcelButton onClick={handleExportExcel} disabled={isLoading} label="Excel" />
                <button
                  type="button"
                  onClick={() => handleImprimirRendicion('A4')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <PrinterIcon className="h-4 w-4" />
                  A4
                </button>
                <button
                  type="button"
                  onClick={() => handleImprimirRendicion('TICKET')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <PrinterIcon className="h-4 w-4" />
                  80mm
                </button>
                {canCerrar && (
                  <button
                    type="button"
                    onClick={() => abrirFormulario('CIERRE')}
                    className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 cursor-pointer"
                  >
                    Cerrar Sesión
                  </button>
                )}
              </>
            )}
          </>
        }
      />

      {!tieneSesionAbierta ? (
        isLoading && cajasOperativas.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200/60 dark:border-slate-800/60">
            <div className="w-8 h-8 border-4 border-[#01a59c] border-t-transparent rounded-full animate-spin" />
            <p className="mt-4 text-slate-500 font-medium text-sm">Verificando estado de tu sesión de caja chica...</p>
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="p-8 sm:p-12 text-center max-w-2xl mx-auto space-y-5">
              <div className="w-16 h-16 rounded-3xl bg-[#01a59c]/10 text-[#01a59c] flex items-center justify-center mx-auto shadow-sm border border-[#01a59c]/20">
                <LockClosedIcon className="h-8 w-8" />
              </div>

              <div className="space-y-1.5">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  No tienes una sesión de caja chica abierta
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Para registrar egresos, entregar vales provisionales, reponer fondos o realizar el arqueo es indispensable aperturar una sesión de caja chica.
                </p>
              </div>

              {cajasOperativas.length === 0 ? (
                <div className="p-4 rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/20 text-xs text-amber-800 dark:text-amber-200">
                  No tienes cajas chicas activas asignadas en esta sucursal.{' '}
                  {canAdmin ? (
                    <Link to="/cajas-chicas" className="underline font-bold">
                      Configura una en Gestión → Cajas Chicas
                    </Link>
                  ) : (
                    'Solicita el alta a Administración (Manager).'
                  )}
                </div>
              ) : (
                <div className="space-y-4 max-w-md mx-auto pt-1">
                  {cajasOperativas.length > 1 && (
                    <div className="text-left">
                      <SearchableSelect
                        label="Seleccionar Caja Chica *"
                        options={cajaAperturaOptions}
                        value={cajaAperturaId}
                        onChange={(v) => setCajaAperturaId(v || '')}
                        allowEmpty={false}
                      />
                    </div>
                  )}

                  {cajaParaAperturar && (
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between gap-3">
                      <div className="text-left min-w-0">
                        <div className="font-mono font-bold text-[#01a59c]">{cajaParaAperturar.identificador_caja}</div>
                        <div className="font-bold text-slate-900 dark:text-white truncate">{cajaParaAperturar.nombre}</div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[11px] text-slate-400">Saldo Disponible</div>
                        <div className="font-mono font-bold text-sm text-slate-900 dark:text-white">
                          {cajaParaAperturar.moneda_id === 'USD' ? 'US$' : 'S/'} {Number(cajaParaAperturar.monto_actual || 0).toFixed(2)}
                        </div>
                      </div>
                    </div>
                  )}

                  {canAperturar ? (
                    <button
                      type="button"
                      disabled={isAperturando || !cajaParaAperturar}
                      onClick={() => handleAperturar(cajaParaAperturar)}
                      className="py-3 px-6 text-sm font-bold flex items-center gap-2 mx-auto rounded-xl bg-[#01a59c] hover:bg-[#018e86] text-white shadow-md shadow-[#01a59c]/20 cursor-pointer disabled:opacity-50"
                    >
                      <PlusIcon className="h-5 w-5" />
                      {isAperturando ? 'Aperturando Sesión...' : 'Aperturar Sesión Ahora'}
                    </button>
                  ) : (
                    <p className="text-xs text-amber-600 dark:text-amber-400 font-medium">
                      Tu perfil no cuenta con el permiso <code className="font-mono">caja_chica.aperturar</code>.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        )
      ) : hayFormularioAbierto ? (
        <>
          {movModalModo === 'EGRESO' && sesion && (
            <EgresoModal
              isOpen
              onClose={() => setMovModalModo(null)}
              sesion={sesion}
              caja={cajaActiva}
              onSuccess={loadData}
              variant="inline"
            />
          )}

          {movModalModo === 'INGRESO' && sesion && (
            <IngresoModal
              isOpen
              onClose={() => setMovModalModo(null)}
              sesion={sesion}
              caja={cajaActiva}
              onSuccess={loadData}
              variant="inline"
            />
          )}

          {isCierreOpen && sesion && (
            <CierreSesionModal
              isOpen={isCierreOpen}
              onClose={() => setIsCierreOpen(false)}
              sesion={sesion}
              montoValesPendientes={valesPendientes}
              puedeVerTotalesProp={puedeVerTotalesEfectivo}
              onSuccess={loadData}
              variant="inline"
            />
          )}

          {isValeOpen && sesion && (
            <ValesModal
              isOpen={isValeOpen}
              onClose={() => setIsValeOpen(false)}
              sesion={sesion}
              onSuccess={loadData}
              variant="inline"
            />
          )}

          {rendirValeTarget && (
            <RendirValeModal
              isOpen={Boolean(rendirValeTarget)}
              onClose={() => setRendirValeTarget(null)}
              vale={rendirValeTarget}
              onSuccess={loadData}
              variant="inline"
            />
          )}
        </>
      ) : (
        <>
          <KpiSummary
            items={[
              {
                label: 'Saldo Inicial',
                value: puedeVerTotalesEfectivo ? Number(sesion?.monto_inicial || 0) : '••••••',
                currency: puedeVerTotalesEfectivo,
                tone: 'default'
              },
              {
                label: 'Reposiciones',
                value: puedeVerTotalesEfectivo ? Number(sesion?.monto_reembolsado || 0) : '••••••',
                currency: puedeVerTotalesEfectivo,
                tone: 'teal'
              },
              { label: 'Gastos', value: Number(sesion?.monto_gastado || 0), currency: true, tone: 'danger' },
              { label: 'Vales Por Rendir', value: valesPendientes, currency: true, tone: 'muted' },
              {
                label: 'Saldo Teórico',
                value: puedeVerTotalesEfectivo ? saldoActual : '••••••',
                currency: puedeVerTotalesEfectivo,
                tone: 'teal'
              }
            ]}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'movimientos', label: `Movimientos (${movimientos.length})` },
                { id: 'vales', label: `Vales (${vales.length})` },
                { id: 'auditoria', label: `Auditoría (${auditoria.length})` },
                { id: 'sesiones', label: `Historial Sesiones (${sesiones.length})` }
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer transition-colors ${
                    tab === t.id
                      ? 'bg-[#01a59c] text-white'
                      : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            {canAdmin && (
              <Link
                to="/cajas-chicas"
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
              >
                Administrar en Manager
              </Link>
            )}
          </div>

          {tab === 'movimientos' && (
            <DataTable
              data={movimientos}
              columns={movimientosColumns}
              pagination={true}
              loading={isLoading}
              emptyMessage="Sin movimientos registrados en esta sesión."
              getRowClassName={(m) => (m.estado === 'ANULADO' ? 'opacity-50 line-through' : '')}
            />
          )}

          {tab === 'vales' && (
            <DataTable
              data={vales}
              columns={valesColumns}
              pagination={true}
              loading={isLoading}
              emptyMessage="Sin vales provisionales en esta sesión."
            />
          )}

          {tab === 'auditoria' && <DataTable data={auditoria} columns={audColumns} pagination={true} loading={isLoading} />}

          {tab === 'sesiones' && <DataTable data={sesiones} columns={sesionesColumns} pagination={true} loading={isLoading} />}

          {totales.length > 0 && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs">
              <span className="font-bold block mb-1">Totales de Cierre / Arqueo ({arqueos.length} denominaciones):</span>
              {totales.map((t) => (
                <div key={t.id} className="flex flex-wrap gap-4 font-mono">
                  <span>Sistema: {simboloMoneda} {Number(t.monto_sistema || 0).toFixed(2)}</span>
                  <span>Declarado: {simboloMoneda} {Number(t.monto_declarado || 0).toFixed(2)}</span>
                  <span>Diferencia: {simboloMoneda} {Number(t.diferencia || 0).toFixed(2)}</span>
                  {t.resolucion_diferencia && <span>Resolución: {t.resolucion_diferencia}</span>}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {(anularTarget || anularValeTarget) && (
        <Modal
          isOpen={Boolean(anularTarget || anularValeTarget)}
          onClose={() => {
            setAnularTarget(null)
            setAnularValeTarget(null)
          }}
          variant="modal"
          size="md"
          title={anularValeTarget ? 'Anular Vale Provisional' : 'Anular Movimiento de Caja Chica'}
          confirmText="Confirmar Anulación"
          onConfirm={handleConfirmAnular}
          isProcessing={anulando}
        >
          <div className="space-y-2 text-xs">
            <p className="text-slate-600 dark:text-slate-300">
              {anularValeTarget
                ? `Se anulará el vale ${anularValeTarget.correlativo} y se restituirá el saldo.`
                : 'La anulación lógica revertirá el saldo en caja chica y quedará registrada en auditoría.'}
            </p>
            <input
              type="text"
              value={motivoAnulacion}
              onChange={(e) => setMotivoAnulacion(e.target.value)}
              placeholder="Motivo obligatorio de anulación..."
              className="w-full px-3.5 py-2.5 bg-slate-50/60 dark:bg-slate-800/70 border-2 border-slate-200 dark:border-slate-700 rounded-xl focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 focus:outline-none"
            />
          </div>
        </Modal>
      )}

      {revisionTarget && (
        <Modal
          isOpen={Boolean(revisionTarget)}
          onClose={() => setRevisionTarget(null)}
          variant="modal"
          size="md"
          title="Revisión Contable / Administrativa"
          confirmText="Guardar Revisión"
          onConfirm={handleGuardarRevision}
          isProcessing={revisando}
        >
          <div className="space-y-3 text-xs">
            <SearchableSelect
              label="Estado de Revisión *"
              options={REVISION_OPTIONS}
              value={estadoRevision}
              onChange={(v) => setEstadoRevision(v || 'REVISADO')}
              allowEmpty={false}
            />
            <div>
              <label className="block font-bold mb-1">Nota de Revisión / Observación</label>
              <textarea
                rows={2}
                value={notaRevision}
                onChange={(e) => setNotaRevision(e.target.value)}
                placeholder="Ej. Comprobante conforme o falta RUC legible..."
                className="w-full px-3.5 py-2.5 bg-slate-50/60 dark:bg-slate-800/70 border-2 border-slate-200 dark:border-slate-700 rounded-xl focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 focus:outline-none"
              />
            </div>
          </div>
        </Modal>
      )}

      {sustentoTarget && (
        <Modal
          isOpen={Boolean(sustentoTarget)}
          onClose={() => setSustentoTarget(null)}
          variant="modal"
          size="lg"
          title="Sustento Digital del Gasto"
          hideConfirm={true}
          cancelText="Cerrar"
        >
          <div className="space-y-3 text-xs">
            {sustentoTarget.foto_comprobante && (
              <img
                src={sustentoTarget.foto_comprobante}
                alt="Comprobante"
                className="max-h-[420px] mx-auto rounded-lg border border-slate-200"
              />
            )}
            {sustentoTarget.archivo_pdf && (
              <iframe title="Sustento PDF" src={sustentoTarget.archivo_pdf} className="w-full h-[420px] rounded-lg border" />
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}
