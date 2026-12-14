import { useEffect, useState, useCallback, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  ChevronUpDownIcon,
  LockClosedIcon,
  PlusIcon
} from '@heroicons/react/24/outline'
import PageHeader from '../../../components/ui/PageHeader.jsx'
import { DataTable } from '../../../components/ui/DataTable.jsx'
import KpiSummary from '../../../components/ui/KpiSummary.jsx'
import Modal from '../../../components/ui/Modal.jsx'
import { ModalConfirmacion } from '../../../components/ui/ModalConfirmacion.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import { useRefresh } from '../../../hooks/useRefresh.js'
import { usePermission } from '../../../hooks/usePermission.js'
import {
  ActionCell,
  DeleteRowButton,
  DuplicateRowButton,
  EditRowButton,
  ExportExcelButton,
  ExportPdfButton,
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
import { formatearFechaHora } from '../../../utils/Operaciones.js'

const getInicioMesStr = () => {
  const hoy = new Date()
  return toDateStr(new Date(hoy.getFullYear(), hoy.getMonth(), 1))
}

const TIPOS_REVISABLES = new Set(['EGRESO', 'INGRESO', 'REEMBOLSO', 'DEVOLUCION'])

export default function CajaChica() {
  const { hasPermission, user } = usePermission()
  const canAdmin = hasPermission('caja_chica.administrar')
  const canEditar = hasPermission('caja_chica.editar')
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
  const [enviarComprasTarget, setEnviarComprasTarget] = useState(null)
  const [enviandoCompras, setEnviandoCompras] = useState(false)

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
        sublabel:
          canVerTotales && c.monto_actual !== null
            ? `Saldo: ${c.moneda_id === 'USD' ? 'US$' : 'S/'} ${Number(c.monto_actual || 0).toFixed(2)}`
            : 'Saldo: ••••••'
      })),
    [cajasOperativas, canVerTotales]
  )

  const movimientos = detalle?.movimientos || []
  const vales = detalle?.vales || []
  const arqueos = detalle?.arqueos || []
  const totales = detalle?.totales || []
  const saldosPorMetodo = detalle?.saldos_por_metodo || cajaActiva?.saldos_por_metodo || []
  const efectivoDisponible = detalle?.efectivo_disponible ?? null
  const valesPendientes = Number(detalle?.monto_vales_pendientes || 0)
  const valesPendientesCount = useMemo(
    () => vales.filter((v) => v.estado === 'ENTREGADO').length,
    [vales]
  )
  const puedeVerTotalesEfectivo = detalle?.puede_ver_totales_cierre ?? canVerTotales
  const monedaCaja = String(cajaActiva?.moneda_id || 'PEN').toUpperCase()
  const simboloMoneda = monedaCaja === 'USD' ? 'US$' : 'S/'
  const otrosIngresos = Number(sesion?.monto_otros_ingresos || 0)
  const saldoActual = sesion
    ? sesion.monto_sistema !== null && sesion.monto_sistema !== undefined
      ? Number(sesion.monto_sistema)
      : Number(sesion.monto_inicial || 0) +
      Number(sesion.monto_reembolsado || 0) +
      otrosIngresos -
      Number(sesion.monto_gastado || 0)
    : 0
  const saldoDisponibleReal = Math.max(0, saldoActual - valesPendientes)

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

  const getRevisionOptionsForMov = useCallback(
    (m) => {
      if (!m || m.estado === 'ANULADO' || !TIPOS_REVISABLES.has(m.tipo_movimiento)) return []
      const rev = m.estado_revision || 'PENDIENTE_REVISION'
      if (rev === 'REVISADO') {
        if (canAdmin && !m.compra_id && !m.comprobante_id) {
          return [{ value: 'OBSERVADO', label: 'OBSERVADO (Reabrir con motivo)' }]
        }
        return []
      }
      const esPropio = Boolean(user?.id && m.usuario_id === user.id && !canAdmin)
      return [
        ...(!esPropio ? [{ value: 'REVISADO', label: 'REVISADO (Conforme)' }] : []),
        { value: 'OBSERVADO', label: 'OBSERVADO (Con nota)' }
      ]
    },
    [canAdmin, user?.id]
  )

  const handleGuardarRevision = async () => {
    if (!revisionTarget) return
    if (estadoRevision === 'OBSERVADO' && !notaRevision.trim()) {
      toast.error('Nota requerida', 'Ingrese la nota de observación.')
      return
    }
    if (revisionTarget.estado_revision === 'OBSERVADO' && estadoRevision === 'REVISADO' && !notaRevision.trim()) {
      toast.error('Subsanación requerida', 'Ingrese la nota de subsanación para aprobar un movimiento observado.')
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

  const confirmarEnviarCompras = useCallback(async () => {
    if (!enviarComprasTarget) return
    setEnviandoCompras(true)
    const res = await cajaChicaController.enviarACompras(enviarComprasTarget.id)
    setEnviandoCompras(false)
    if (res.success) {
      toast.success('Enviado a Compras', 'Se generó el registro en Compras sin duplicar egreso de caja.')
      setEnviarComprasTarget(null)
      await loadData()
    } else {
      toast.error('No se pudo enviar a Compras', res.message)
    }
  }, [enviarComprasTarget, loadData])

  const handleImprimirRendicion = useCallback(async (formato = 'A4', targetSesionId = sesionActivaId) => {
    if (!targetSesionId) return
    const res = await cajaChicaController.obtenerHojaRendicion(targetSesionId)
    if (!res.success || !res.data) {
      toast.error('Error al generar rendición', res.message)
      return
    }
    imprimirHojaRendicion(res.data, formato)
  }, [sesionActivaId])

  const handleExportExcel = () => {
    const rows = movimientos.map((m) => ({
      Fecha: formatearFechaHora(m.fecha_comprobante || m.created_at),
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
          const opcionesRev = getRevisionOptionsForMov(m)
          const puedeAnularMov =
            canAnular &&
            m.estado === 'APROBADO' &&
            m.estado_revision !== 'REVISADO' &&
            !m.vale_id &&
            !m.compra_id &&
            !m.comprobante_id
          return (
            <ActionCell>
              {(m.foto_comprobante || m.archivo_pdf) && (
                <ViewRowButton
                  onClick={() => setSustentoTarget(m)}
                  title="Ver sustento digital"
                />
              )}
              {canEditar && opcionesRev.length > 0 && (
                <EditRowButton
                  onClick={() => {
                    setRevisionTarget(m)
                    setEstadoRevision(opcionesRev[0]?.value || 'OBSERVADO')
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
                    onClick={() => setEnviarComprasTarget(m)}
                    title="Enviar a Compras"
                  />
                )}
              {puedeAnularMov && (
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
        accessorFn: (m) => m.fecha_comprobante || m.created_at || '',
        cell: ({ getValue }) => <span className=" whitespace-nowrap text-xs">{formatearFechaHora(getValue())}</span>
      },
      {
        accessorKey: 'tipo_movimiento',
        header: 'Tipo / Método',
        cell: ({ row }) => {
          const m = row.original
          const metLabel = m.metodo_pago_nombre || (['1', '01'].includes(String(m.metodo_pago_id || '1')) ? 'EFECTIVO' : m.metodo_pago_id)
          return (
            <div className="text-xs">
              <div className="font-bold">{m.tipo_movimiento}</div>
              <div className="text-[10px] text-slate-400">{metLabel}</div>
            </div>
          )
        }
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
          cellClassName: 'text-right  font-bold whitespace-nowrap text-xs'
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
          const rev = m.estado_revision || 'PENDIENTE_REVISION'
          const opcionesRev = getRevisionOptionsForMov(m)
          const puedeCambiarRev = canEditar && opcionesRev.length > 0
          const badgeClass =
            rev === 'REVISADO'
              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
              : rev === 'OBSERVADO'
                ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300'
          return (
            <div className="space-y-1">
              <div className="text-[10px] font-bold">{m.estado}</div>
              {TIPOS_REVISABLES.has(m.tipo_movimiento) && m.estado !== 'ANULADO' && (
                <>
                  {puedeCambiarRev ? (
                    <button
                      type="button"
                      onClick={() => {
                        setRevisionTarget(m)
                        setEstadoRevision(opcionesRev[0]?.value || 'OBSERVADO')
                        setNotaRevision(m.nota_revision || '')
                      }}
                      title="Clic para cambiar estado de revisión"
                      className={`inline-flex items-center gap-0.5 px-2.5 py-0.5 rounded-full border border-current/25 text-[10px] font-bold cursor-pointer hover:ring-2 hover:ring-[#01a59c]/30 transition-all ${badgeClass}`}
                    >
                      {rev}
                      <ChevronUpDownIcon className="h-3 w-3 shrink-0" />
                    </button>
                  ) : (
                    <span
                      title={
                        rev === 'REVISADO'
                          ? 'Movimiento conformado (inmutable en operación diaria)'
                          : 'Requiere permiso caja_chica.editar para revisar (R201)'
                      }
                      className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${badgeClass}`}
                    >
                      {rev}
                    </span>
                  )}
                  {m.nota_revision && (
                    <div className="text-[10px] text-slate-400 truncate max-w-[160px] mx-auto" title={m.nota_revision}>
                      {m.nota_revision}
                    </div>
                  )}
                </>
              )}
            </div>
          )
        }
      }
    ],
    [simboloMoneda, canEditar, canEnviarCompras, canAnular, getRevisionOptionsForMov]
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
        cell: ({ getValue }) => <span className=" font-bold text-xs">{getValue()}</span>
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
        cell: ({ getValue }) => <span className=" text-xs">{getValue()}</span>
      },
      {
        accessorKey: 'monto_entregado',
        header: 'Entregado',
        enableColumnFilter: false,
        meta: {
          headerClassName: 'text-right',
          cellClassName: 'text-right  font-bold whitespace-nowrap text-xs'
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
      {
        id: 'acciones',
        header: 'Acciones',
        enableColumnFilter: false,
        enableSorting: false,
        cell: ({ row }) => (
          <ActionCell>
            <ViewRowButton
              onClick={() => handleImprimirRendicion('A4', row.original.id)}
              title="Imprimir Hoja de Rendición (A4)"
            />
          </ActionCell>
        )
      },
      { accessorKey: 'caja_nombre', header: 'Caja Chica' },
      { accessorKey: 'usuario_nombre', header: 'Responsable' },
      {
        accessorKey: 'fecha_apertura',
        header: 'Apertura',
        cell: ({ getValue }) => formatearFechaHora(getValue())
      },
      {
        accessorKey: 'monto_inicial',
        header: 'Inicial',
        enableColumnFilter: false,
        cell: ({ row }) => {
          const s = row.original
          const sym = String(s.moneda_id || 'PEN').toUpperCase() === 'USD' ? 'US$' : 'S/'
          if (s.monto_inicial === null || (s.estado === 'ABIERTA' && !canVerTotales)) {
            return <span className="font-mono">••••••</span>
          }
          return <span className="font-mono">{sym} {Number(s.monto_inicial || 0).toFixed(2)}</span>
        }
      },
      {
        id: 'ingresos_totales',
        header: 'Ingresos',
        enableColumnFilter: false,
        accessorFn: (s) => Number(s.monto_reembolsado || 0) + Number(s.monto_otros_ingresos || 0),
        cell: ({ row, getValue }) => {
          const sym = String(row.original.moneda_id || 'PEN').toUpperCase() === 'USD' ? 'US$' : 'S/'
          return <span className="font-mono text-[#01a59c] font-bold">{sym} {Number(getValue() || 0).toFixed(2)}</span>
        }
      },
      {
        accessorKey: 'monto_gastado',
        header: 'Egresos',
        enableColumnFilter: false,
        cell: ({ row, getValue }) => {
          const sym = String(row.original.moneda_id || 'PEN').toUpperCase() === 'USD' ? 'US$' : 'S/'
          return <span className="font-mono text-rose-600 font-bold">{sym} {Number(getValue() || 0).toFixed(2)}</span>
        }
      },
      {
        id: 'saldo_neto',
        header: 'Saldo Neto',
        enableColumnFilter: false,
        accessorFn: (s) =>
          s.monto_sistema !== null && s.monto_sistema !== undefined
            ? Number(s.monto_sistema)
            : s.monto_inicial === null
              ? null
              : Number(s.monto_inicial || 0) +
                Number(s.monto_reembolsado || 0) +
                Number(s.monto_otros_ingresos || 0) -
                Number(s.monto_gastado || 0),
        cell: ({ row, getValue }) => {
          const s = row.original
          const sym = String(s.moneda_id || 'PEN').toUpperCase() === 'USD' ? 'US$' : 'S/'
          const val = getValue()
          if (val === null || (s.estado === 'ABIERTA' && !canVerTotales)) {
            return <span className="font-mono font-bold">••••••</span>
          }
          return <span className="font-mono font-bold">{sym} {Number(val || 0).toFixed(2)}</span>
        }
      },
      {
        accessorKey: 'estado',
        header: 'Estado',
        enableColumnFilter: false,
        cell: ({ getValue }) => (
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${getValue() === 'ABIERTA'
              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
              : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
          >
            {getValue()}
          </span>
        )
      }
    ],
    [canVerTotales, handleImprimirRendicion]
  )

  const audColumns = useMemo(
    () => [
      {
        accessorKey: 'created_at',
        header: 'Fecha',
        cell: ({ getValue }) => formatearFechaHora(getValue())
      },
      { accessorKey: 'accion', header: 'Acción' },
      { accessorKey: 'usuario_nombre', header: 'Usuario' },
      {
        accessorKey: 'saldo_anterior',
        header: 'Saldo Ant.',
        cell: ({ row, getValue }) => {
          const a = row.original
          const sym = String(a.moneda_id || 'PEN').toUpperCase() === 'USD' ? 'US$' : 'S/'
          if (getValue() === null || (a.sesion_estado === 'ABIERTA' && !canVerTotales)) {
            return <span className="font-mono">••••••</span>
          }
          return <span className="font-mono">{sym} {Number(getValue() || 0).toFixed(2)}</span>
        }
      },
      {
        accessorKey: 'monto_afectado',
        header: 'Operado',
        cell: ({ row, getValue }) => {
          const sym = String(row.original.moneda_id || 'PEN').toUpperCase() === 'USD' ? 'US$' : 'S/'
          return <span className="font-mono font-bold">{sym} {Number(getValue() || 0).toFixed(2)}</span>
        }
      },
      {
        accessorKey: 'saldo_nuevo',
        header: 'Saldo Nuevo',
        cell: ({ row, getValue }) => {
          const a = row.original
          const sym = String(a.moneda_id || 'PEN').toUpperCase() === 'USD' ? 'US$' : 'S/'
          if (getValue() === null || (a.sesion_estado === 'ABIERTA' && !canVerTotales)) {
            return <span className="font-mono">••••••</span>
          }
          return <span className="font-mono">{sym} {Number(getValue() || 0).toFixed(2)}</span>
        }
      },
      { accessorKey: 'motivo', header: 'Motivo' }
    ],
    [canVerTotales]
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
                    className="px-3 py-2 rounded-xl text-xs font-bold bg-emerald-800 text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    + Ingreso
                  </button>
                )}
                <ExportExcelButton onClick={handleExportExcel} disabled={isLoading} label="Excel" />
                <ExportPdfButton
                  onClick={() => handleImprimirRendicion('A4', sesionActivaId)}
                  disabled={isLoading}
                  label="Rendición"
                />
                {canCerrar && (
                  <button
                    type="button"
                    onClick={() => abrirFormulario('CIERRE')}
                    className="btn-danger text-xs flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-2 rounded-xl shadow-xs font-semibold cursor-pointer"
                  >
                    <LockClosedIcon className="h-4 w-4" /> Cerrar Turno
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
          <>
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
                        <div className=" font-bold text-[#01a59c]">{cajaParaAperturar.identificador_caja}</div>
                        <div className="font-bold text-slate-900 dark:text-white truncate">{cajaParaAperturar.nombre}</div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[11px] text-slate-400">Saldo Disponible</div>
                        <div className="font-mono font-bold text-sm text-slate-900 dark:text-white">
                          {canVerTotales && cajaParaAperturar.monto_actual !== null
                            ? `${cajaParaAperturar.moneda_id === 'USD' ? 'US$' : 'S/'} ${Number(cajaParaAperturar.monto_actual || 0).toFixed(2)}`
                            : '••••••'}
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
                      Tu perfil no cuenta con el permiso <code className="">caja_chica.aperturar</code>.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="space-y-4 pt-2">
            <div className="flex flex-wrap gap-2 text-sm">
              {[
                { id: 'sesiones', label: `Historial Sesiones (${sesiones.length})` },
                { id: 'auditoria', label: `Auditoría (${auditoria.length})` }
              ].map((t) => {
                const activeTab = tab === 'auditoria' ? 'auditoria' : 'sesiones'
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer transition-colors ${activeTab === t.id
                      ? 'bg-[#01a59c] text-white'
                      : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                  >
                    {t.label}
                  </button>
                )
              })}
            </div>
            {tab === 'auditoria' ? (
              <DataTable data={auditoria} columns={audColumns} pagination={true} loading={isLoading} />
            ) : (
              <DataTable data={sesiones} columns={sesionesColumns} pagination={true} loading={isLoading} />
            )}
          </div>
          </>
        )
      ) : hayFormularioAbierto ? (
        <>
          {movModalModo === 'EGRESO' && sesion && (
            <EgresoModal
              isOpen
              onClose={() => setMovModalModo(null)}
              sesion={sesion}
              caja={cajaActiva}
              saldosPorMetodo={saldosPorMetodo}
              puedeVerTotales={puedeVerTotalesEfectivo}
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
              saldosPorMetodo={saldosPorMetodo}
              puedeVerTotales={puedeVerTotalesEfectivo}
              onSuccess={loadData}
              variant="inline"
            />
          )}

          {isCierreOpen && sesion && (
            <CierreSesionModal
              isOpen={isCierreOpen}
              onClose={() => setIsCierreOpen(false)}
              sesion={sesion}
              caja={cajaActiva}
              saldosPorMetodo={saldosPorMetodo}
              movimientos={movimientos}
              montoValesPendientes={valesPendientes}
              valesPendientesCount={valesPendientesCount}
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
              caja={cajaActiva}
              efectivoDisponible={efectivoDisponible}
              puedeVerTotales={puedeVerTotalesEfectivo}
              onSuccess={loadData}
              variant="inline"
            />
          )}

          {rendirValeTarget && (
            <RendirValeModal
              isOpen={Boolean(rendirValeTarget)}
              onClose={() => setRendirValeTarget(null)}
              vale={rendirValeTarget}
              caja={cajaActiva}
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
                value: puedeVerTotalesEfectivo && sesion?.monto_inicial !== null ? Number(sesion?.monto_inicial || 0) : '••••••',
                currency: puedeVerTotalesEfectivo && sesion?.monto_inicial !== null,
                prefix: puedeVerTotalesEfectivo && sesion?.monto_inicial !== null ? simboloMoneda : undefined,
                tone: 'default'
              },
              {
                label: 'Ingresos',
                value: puedeVerTotalesEfectivo ? Number(sesion?.monto_reembolsado || 0) + otrosIngresos : '••••••',
                currency: puedeVerTotalesEfectivo,
                prefix: puedeVerTotalesEfectivo ? simboloMoneda : undefined,
                tone: 'teal'
              },
              {
                label: 'Egresos',
                value: Number(sesion?.monto_gastado || 0),
                currency: true,
                prefix: simboloMoneda,
                tone: 'danger'
              },
              {
                label: 'Vales Por Rendir',
                value: valesPendientes,
                currency: true,
                prefix: simboloMoneda,
                tone: 'muted'
              },
              {
                label: 'Saldo Disponible',
                value: puedeVerTotalesEfectivo ? saldoDisponibleReal : '••••••',
                currency: puedeVerTotalesEfectivo,
                prefix: puedeVerTotalesEfectivo ? simboloMoneda : undefined,
                tone: 'teal'
              }
            ]}
          />

          {saldosPorMetodo.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-slate-600 dark:text-slate-300">
              <span className="font-semibold text-slate-400">Sub-saldos por método:</span>
              {saldosPorMetodo.map((s) => (
                <span key={s.metodo_pago_id} className="inline-flex items-center gap-1.5 font-mono">
                  <span className="font-sans font-bold text-slate-700 dark:text-slate-200">{s.metodo_nombre}:</span>
                  <span className="font-bold text-[#01a59c]">
                    {puedeVerTotalesEfectivo && s.saldo_actual !== null
                      ? `${simboloMoneda} ${Number(s.saldo_actual || 0).toFixed(2)}`
                      : '••••••'}
                  </span>
                </span>
              ))}
            </div>
          )}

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
                  className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer transition-colors ${tab === t.id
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
                <div key={t.id} className="flex flex-wrap gap-4 ">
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
            {user?.id && revisionTarget.usuario_id === user.id && !canAdmin && (
              <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 text-amber-800 dark:text-amber-200">
                Segregación de funciones (R201): No puedes auto-aprobar como REVISADO un movimiento registrado por ti mismo.
              </div>
            )}
            <SearchableSelect
              label="Estado de Revisión *"
              options={getRevisionOptionsForMov(revisionTarget)}
              value={estadoRevision}
              onChange={(v) => setEstadoRevision(v || 'OBSERVADO')}
              allowEmpty={false}
            />
            <div>
              <label className="block font-bold mb-1">Nota de Revisión / Observación</label>
              <textarea
                rows={2}
                value={notaRevision}
                onChange={(e) => setNotaRevision(e.target.value)}
                placeholder="Ej. Comprobante conforme o detalle de observación..."
                className="w-full px-3.5 py-2.5 bg-slate-50/60 dark:bg-slate-800/70 border-2 border-slate-200 dark:border-slate-700 rounded-xl focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 focus:outline-none"
              />
            </div>
          </div>
        </Modal>
      )}

      <ModalConfirmacion
        isOpen={Boolean(enviarComprasTarget)}
        onClose={() => !enviandoCompras && setEnviarComprasTarget(null)}
        onConfirm={confirmarEnviarCompras}
        isLoading={enviandoCompras}
        variant="primary"
        title="¿Enviar comprobante a Compras?"
        message={
          enviarComprasTarget
            ? `Se generará el registro formal en Compras y Cuentas por Pagar (ya pagado) para ${enviarComprasTarget.serie}-${enviarComprasTarget.correlativo} por ${simboloMoneda} ${Number(enviarComprasTarget.total || 0).toFixed(2)}, sin volver a descontar saldo de Caja Chica.`
            : ''
        }
        confirmText="Sí, enviar a Compras"
      />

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
