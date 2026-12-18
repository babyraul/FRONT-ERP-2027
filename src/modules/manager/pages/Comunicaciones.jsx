import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeftIcon,
  ArrowPathIcon,
  ChatBubbleLeftRightIcon,
  MagnifyingGlassIcon,
  PaperAirplaneIcon,
  PlayIcon,
  XMarkIcon
} from '@heroicons/react/24/outline'
import PageHeader from '../../../components/ui/PageHeader.jsx'
import { DataTable } from '../../../components/ui/DataTable.jsx'
import Modal from '../../../components/ui/Modal.jsx'
import ModalConfirmacion from '../../../components/ui/ModalConfirmacion.jsx'
import Button from '../../../components/ui/Button.jsx'
import KpiSummary from '../../../components/ui/KpiSummary.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import {
  ActionCell,
  DeleteRowButton,
  EditRowButton,
  ExportExcelButton,
  NewButton,
  ReactivateRowButton,
  RefreshButton,
  ToolbarActionButton,
  ViewRowButton
} from '../../../components/ui/ActionButtons.jsx'
import { useRefresh } from '../../../hooks/useRefresh.js'
import { usePermission } from '../../../hooks/usePermission.js'
import { exportToExcel } from '../../../utils/exportExcel.js'
import { toast } from '../../../utils/toast.js'
import { comunicacionesController } from '../controllers/comunicaciones.js'
import { empresaController } from '../controllers/empresa.js'
import { sucursalController } from '../controllers/sucursal.js'
import ComunicacionConfigModal from '../components/ComunicacionConfigModal.jsx'
import EnviarPruebaWhatsappModal from '../components/EnviarPruebaWhatsappModal.jsx'
import { formatearFechaHora } from '../../../utils/Operaciones.js'

const ENVIO_STATUS_OPTIONS = [
  { value: '', label: 'Todos los estados' },
  { value: 'PENDIENTE', label: 'Pendiente' },
  { value: 'PROCESANDO', label: 'Procesando' },
  { value: 'ENVIADO', label: 'Enviado' },
  { value: 'ENTREGADO', label: 'Entregado' },
  { value: 'LEIDO', label: 'Leído' },
  { value: 'FALLIDO', label: 'Fallido' },
  { value: 'CANCELADO', label: 'Cancelado' }
]

const ENVIO_BADGE_MAP = {
  PENDIENTE: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  PROCESANDO: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
  ENVIADO: 'bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300',
  ENTREGADO: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  LEIDO: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  FALLIDO: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
  CANCELADO: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
}

function formatDateTime(val) {
  return formatearFechaHora(val, '—')
}

export function Comunicaciones() {
  const { hasPermission } = usePermission()

  const canConfigurar =
    hasPermission('comunicaciones.configurar') ||
    hasPermission('comunicaciones.editar') ||
    hasPermission('comunicaciones.crear') ||
    hasPermission('empresas.editar') ||
    hasPermission('configuracion.editar')

  const canEliminarConfig =
    hasPermission('comunicaciones.configurar') ||
    hasPermission('comunicaciones.eliminar') ||
    hasPermission('empresas.editar') ||
    hasPermission('configuracion.editar')

  const canEnviar = hasPermission('comunicaciones.enviar') || canConfigurar

  const [activeSection, setActiveSection] = useState('instancias') // 'instancias' | 'envios'
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [queueBusy, setQueueBusy] = useState(false)

  // Datos principales
  const [configs, setConfigs] = useState([])
  const [envios, setEnvios] = useState([])
  const [resumen, setResumen] = useState({
    PENDIENTE: 0,
    PROCESANDO: 0,
    ENVIADO: 0,
    ENTREGADO: 0,
    LEIDO: 0,
    FALLIDO: 0,
    CANCELADO: 0
  })
  const [empresas, setEmpresas] = useState([])
  const [sucursales, setSucursales] = useState([])

  // Filtros Instancias
  const [estadoFiltro, setEstadoFiltro] = useState('todos') // 'todos' | 'activos' | 'inactivos'
  const [busqConfig, setBusqConfig] = useState('')

  // Filtros Envíos
  const [estadoEnvioFiltro, setEstadoEnvioFiltro] = useState('')
  const [busqEnvio, setBusqEnvio] = useState('')

  // Modales
  const [isModalOpen, setModalOpen] = useState(false)
  const [configEdit, setConfigEdit] = useState(null)
  const [isTestModalOpen, setTestModalOpen] = useState(false)
  const [envioDetalle, setEnvioDetalle] = useState(null)
  const [confirmAction, setConfirmAction] = useState(null)
  const [confirmLoading, setConfirmLoading] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    const [resConf, resEnv, resSum, resEmp, resSuc] = await Promise.all([
      comunicacionesController.getConfiguraciones(),
      comunicacionesController.getEnvios({ limit: 150 }),
      comunicacionesController.getResumenEnvios(),
      empresaController.getAll().catch(() => ({ success: false, data: [] })),
      sucursalController.getAll().catch(() => ({ success: false, data: [] }))
    ])

    if (resConf.success) setConfigs(resConf.data)
    else toast.error('Error al cargar instancias WhatsApp', resConf.message)

    if (resEnv.success) setEnvios(resEnv.data)
    if (resSum.success && resSum.data) setResumen(resSum.data)
    if (resEmp.success) setEmpresas(resEmp.data || [])
    if (resSuc.success) setSucursales(resSuc.data || [])

    setLoading(false)
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const { isLoading, handleRefresh } = useRefresh(loadData, loading)

  const empresasMap = useMemo(() => {
    const map = new Map()
    empresas.forEach((e) => map.set(String(e.id), e))
    return map
  }, [empresas])

  const sucursalesMap = useMemo(() => {
    const map = new Map()
    sucursales.forEach((s) => map.set(String(s.id), s))
    return map
  }, [sucursales])

  const resolveAlcance = useCallback(
    (row) => {
      if (!row.empresa_id && !row.branch_id) {
        return { tipo: 'GLOBAL', label: 'Global del Sistema', sublabel: 'Fallback multi-tenant' }
      }
      const emp = row.empresa_id ? empresasMap.get(String(row.empresa_id)) : null
      const suc = row.branch_id ? sucursalesMap.get(String(row.branch_id)) : null
      if (row.branch_id) {
        return {
          tipo: 'SUCURSAL',
          label: suc?.sucursal_nombre || `Sucursal (${String(row.branch_id).slice(0, 8)})`,
          sublabel: emp?.razon_social || emp?.nombre_comercial || ''
        }
      }
      return {
        tipo: 'EMPRESA',
        label: emp?.razon_social || emp?.nombre_comercial || `Empresa (${String(row.empresa_id).slice(0, 8)})`,
        sublabel: emp?.ruc ? `RUC: ${emp.ruc}` : ''
      }
    },
    [empresasMap, sucursalesMap]
  )

  // Filtrado de instancias
  const filteredConfigs = useMemo(() => {
    let items = configs
    if (estadoFiltro === 'activos') items = items.filter((c) => c.activo)
    else if (estadoFiltro === 'inactivos') items = items.filter((c) => !c.activo)

    if (busqConfig.trim()) {
      const q = busqConfig.toLowerCase().trim()
      items = items.filter((c) => {
        const alc = resolveAlcance(c)
        return (
          c.instancia?.toLowerCase().includes(q) ||
          c.url?.toLowerCase().includes(q) ||
          alc.label?.toLowerCase().includes(q) ||
          alc.sublabel?.toLowerCase().includes(q)
        )
      })
    }
    return items
  }, [configs, estadoFiltro, busqConfig, resolveAlcance])

  // Filtrado de envíos
  const filteredEnvios = useMemo(() => {
    let items = envios
    if (estadoEnvioFiltro) {
      if (estadoEnvioFiltro === 'ENTREGADO_LEIDO') {
        items = items.filter((e) => e.estado_envio === 'ENTREGADO' || e.estado_envio === 'LEIDO')
      } else {
        items = items.filter((e) => e.estado_envio === estadoEnvioFiltro)
      }
    }
    if (busqEnvio.trim()) {
      const q = busqEnvio.toLowerCase().trim()
      items = items.filter(
        (e) =>
          e.destinatario_whatsapp?.toLowerCase().includes(q) ||
          e.titulo?.toLowerCase().includes(q) ||
          e.contenido_snapshot?.toLowerCase().includes(q) ||
          e.mensaje?.toLowerCase().includes(q) ||
          e.error_resumen?.toLowerCase().includes(q)
      )
    }
    return items
  }, [envios, estadoEnvioFiltro, busqEnvio])

  // KPIs para Monitor de Envíos
  const kpiItems = useMemo(() => {
    const entregadosLeidos = Number(resumen.ENTREGADO || 0) + Number(resumen.LEIDO || 0)
    return [
      {
        label: 'Pendientes en Cola',
        value: Number(resumen.PENDIENTE || 0),
        tone: 'default',
        active: estadoEnvioFiltro === 'PENDIENTE',
        onClick: () => setEstadoEnvioFiltro((prev) => (prev === 'PENDIENTE' ? '' : 'PENDIENTE'))
      },
      {
        label: 'Enviados',
        value: Number(resumen.ENVIADO || 0),
        tone: 'teal',
        active: estadoEnvioFiltro === 'ENVIADO',
        onClick: () => setEstadoEnvioFiltro((prev) => (prev === 'ENVIADO' ? '' : 'ENVIADO'))
      },
      {
        label: 'Entregados / Leídos',
        value: entregadosLeidos,
        tone: 'muted',
        active: estadoEnvioFiltro === 'ENTREGADO_LEIDO',
        onClick: () => setEstadoEnvioFiltro((prev) => (prev === 'ENTREGADO_LEIDO' ? '' : 'ENTREGADO_LEIDO'))
      },
      {
        label: 'Fallidos',
        value: Number(resumen.FALLIDO || 0),
        tone: 'danger',
        active: estadoEnvioFiltro === 'FALLIDO',
        onClick: () => setEstadoEnvioFiltro((prev) => (prev === 'FALLIDO' ? '' : 'FALLIDO'))
      }
    ]
  }, [resumen, estadoEnvioFiltro])

  // Acciones CRUD instancias
  const handleOpenNew = () => {
    setConfigEdit(null)
    setActiveSection('instancias')
    setModalOpen(true)
  }

  const handleOpenEdit = (row) => {
    setConfigEdit(row)
    setModalOpen(true)
  }

  const handleSaveModal = async (payload) => {
    setSaving(true)
    const res = configEdit
      ? await comunicacionesController.updateConfiguracion(configEdit.id, payload)
      : await comunicacionesController.createConfiguracion(payload)
    setSaving(false)

    if (res.success) {
      setModalOpen(false)
      setConfigEdit(null)
      toast.success(
        configEdit ? 'Instancia actualizada correctamente' : 'Instancia configurada correctamente'
      )
      loadData()
    } else {
      toast.error('No se pudo guardar la instancia', res.message)
    }
  }

  const handleInactivarConfig = useCallback((row) => {
    setConfirmAction({
      type: 'inactivarConfig',
      item: row,
      title: 'Suspender instancia',
      confirmText: 'Suspender',
      message: `¿Suspender la instancia "${row.instancia}"? Podrá reactivarse posteriormente.`
    })
  }, [])

  const handleReactivarConfig = useCallback(async (row) => {
    const res = await comunicacionesController.updateConfiguracion(row.id, { activo: true })
    if (res.success) {
      toast.success('Instancia reactivada correctamente')
      loadData()
    } else {
      toast.error(res.message || 'Error al reactivar la instancia')
    }
  }, [loadData])

  // Acciones de cola de envíos
  const handleProcesarCola = async () => {
    setQueueBusy(true)
    const res = await comunicacionesController.procesarCola(15)
    setQueueBusy(false)
    if (res.success) {
      toast.success(
        'Cola procesada',
        `Se encolaron ${res.data?.encolados || 0} mensajes pendientes para despacho.`
      )
      loadData()
    } else {
      toast.error('Error al procesar cola', res.message)
    }
  }

  const handleSincronizarPendientes = async () => {
    setQueueBusy(true)
    const res = await comunicacionesController.sincronizarPendientes()
    setQueueBusy(false)
    if (res.success) {
      toast.success(
        'Estados sincronizados',
        `Revisados: ${res.data?.revisados || 0} · Actualizados: ${res.data?.actualizados || 0}`
      )
      loadData()
    } else {
      toast.error('Error al sincronizar ticks', res.message)
    }
  }

  const handleReintentarEnvio = useCallback(async (envio) => {
    const res = await comunicacionesController.reintentarEnvio(envio.id)
    if (res.success) {
      if (res.data?.success === false) {
        toast.error('Reintento fallido', res.data?.error || 'Evolution API rechazó el envío.')
      } else {
        toast.success('Envío reintentado correctamente')
      }
      loadData()
    } else {
      toast.error('No se pudo reintentar', res.message)
    }
  }, [loadData])

  const handleCancelarEnvio = useCallback((envio) => {
    setConfirmAction({
      type: 'cancelarEnvio',
      item: envio,
      title: 'Cancelar envío pendiente',
      confirmText: 'Cancelar envío',
      message: `¿Cancelar el envío pendiente a +${envio.destinatario_whatsapp}?`
    })
  }, [])

  const ejecutarConfirmAction = async () => {
    if (!confirmAction || confirmLoading) return
    setConfirmLoading(true)
    if (confirmAction.type === 'inactivarConfig') {
      const res = await comunicacionesController.deleteConfiguracion(confirmAction.item.id)
      setConfirmLoading(false)
      if (res.success) {
        toast.success('Instancia suspendida correctamente')
        setConfirmAction(null)
        loadData()
      } else {
        toast.error(res.message || 'Error al suspender la instancia')
      }
      return
    }
    if (confirmAction.type === 'cancelarEnvio') {
      const res = await comunicacionesController.cancelarEnvio(confirmAction.item.id)
      setConfirmLoading(false)
      if (res.success) {
        toast.success('Envío cancelado correctamente')
        setConfirmAction(null)
        loadData()
      } else {
        toast.error('No se pudo cancelar el envío', res.message)
      }
    }
  }

  const handleSincronizarEnvio = useCallback(async (envio) => {
    const res = await comunicacionesController.sincronizarEstadoEnvio(envio.id)
    if (res.success) {
      toast.success(
        res.data?.updated ? 'Estado actualizado desde Evolution API' : 'Sin cambios nuevos de estado'
      )
      loadData()
    } else {
      toast.error('Error al consultar estado remoto', res.message)
    }
  }, [loadData])

  const handleExport = () => {
    if (activeSection === 'instancias') {
      const data = filteredConfigs.map((c) => {
        const alc = resolveAlcance(c)
        return {
          Instancia: c.instancia,
          Alcance: alc.tipo,
          Destino: alc.label,
          URL: c.url,
          'API Key': c.apikey_enmascarada || '',
          'Límite / min': c.rate_limit_por_minuto,
          'Anti-Spam (h)': c.ventana_anti_spam_horas,
          Estado: c.activo ? 'Activo' : 'Inactivo'
        }
      })
      exportToExcel(data, 'instancias_whatsapp', 'Instancias WhatsApp')
      toast.success('Archivo descargado', 'Las instancias de WhatsApp se exportaron a Excel.')
      return
    }

    const data = filteredEnvios.map((e) => ({
      Fecha: formatDateTime(e.created_at),
      Destinatario: e.destinatario_whatsapp || '',
      Título: e.titulo || '',
      Estado: e.estado_envio || '',
      Intentos: e.numero_intento || 0,
      Mensaje: e.contenido_snapshot || e.mensaje || '',
      Error: e.error_resumen || ''
    }))
    exportToExcel(data, 'envios_whatsapp', 'Envíos WhatsApp')
    toast.success('Archivo descargado', 'El historial de envíos WhatsApp se exportó a Excel.')
  }

  const configColumns = useMemo(
    () => [
      {
        header: 'Instancia',
        accessorKey: 'instancia',
        cell: ({ row }) => {
          const tplCount = Object.keys(row.original.plantillas_jsonb || {}).length
          return (
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-md bg-teal-50 dark:bg-teal-950/40 text-[#01a59c] shrink-0">
                <ChatBubbleLeftRightIcon className="h-4 w-4" />
              </div>
              <div className="flex flex-col">
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  {row.original.instancia}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {tplCount > 0 ? `${tplCount} plantilla(s) personalizadas` : 'Plantillas estándar'}
                </span>
              </div>
            </div>
          )
        },
        size: 210
      },
      {
        header: 'Alcance',
        id: 'alcance',
        accessorFn: (row) => {
          const alc = resolveAlcance(row)
          return `${alc.tipo} ${alc.label} ${alc.sublabel}`
        },
        cell: ({ row }) => {
          const alc = resolveAlcance(row.original)
          return (
            <div className="flex flex-col">
              <span className="font-medium text-slate-700 dark:text-slate-200">{alc.label}</span>
              <span className="text-xs text-slate-500 ">
                {alc.tipo}
                {alc.sublabel ? ` · ${alc.sublabel}` : ''}
              </span>
            </div>
          )
        },
        size: 240
      },
      {
        header: 'Servidor Evolution API',
        accessorKey: 'url',
        cell: ({ row }) => (
          <div className="flex flex-col max-w-[260px]">
            <span className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 truncate" title={row.original.url}>
              {row.original.url}
            </span>
            <span className="text-[11px] text-slate-500 ">
              Key: {row.original.apikey_enmascarada || '****'}
            </span>
          </div>
        ),
        size: 260
      },
      {
        header: 'Control Anti-Ban',
        id: 'rate_limit',
        cell: ({ row }) => (
          <div className="flex flex-col text-xs text-slate-600 dark:text-slate-300">
            <span className="font-semibold">{row.original.rate_limit_por_minuto || 15} msg/min</span>
            <span className="text-[11px] text-slate-500">
              Anti-spam: {row.original.ventana_anti_spam_horas || 48}h
            </span>
          </div>
        ),
        size: 140,
        enableColumnFilter: false
      },
      {
        header: 'Estado',
        accessorKey: 'activo',
        cell: ({ row }) => {
          const isActive = row.original.activo
          return (
            <div className="flex justify-center">
              <span className={isActive ? 'badge-green' : 'badge-gray'}>
                {isActive ? 'Activo' : 'Inactivo'}
              </span>
            </div>
          )
        },
        size: 100,
        enableColumnFilter: false
      },
      {
        header: 'Acciones',
        id: 'acciones',
        cell: ({ row }) => {
          const c = row.original
          return (
            <ActionCell>
              <EditRowButton
                onClick={() => handleOpenEdit(c)}
                disabled={!canConfigurar}
                title={canConfigurar ? 'Editar Instancia y Plantillas' : 'Sin permiso'}
              />
              {c.activo ? (
                <DeleteRowButton
                  onClick={() => handleInactivarConfig(c)}
                  disabled={!canEliminarConfig}
                  title={canEliminarConfig ? 'Inactivar Instancia' : 'Sin permiso'}
                />
              ) : (
                <ReactivateRowButton
                  onClick={() => handleReactivarConfig(c)}
                  disabled={!canConfigurar}
                  title={canConfigurar ? 'Reactivar Instancia' : 'Sin permiso'}
                />
              )}
            </ActionCell>
          )
        },
        size: 100,
        enableColumnFilter: false
      }
    ],
    [resolveAlcance, canConfigurar, canEliminarConfig, handleInactivarConfig, handleReactivarConfig]
  )

  const envioColumns = useMemo(
    () => [
      {
        header: 'Fecha',
        accessorKey: 'created_at',
        cell: (info) => (
          <span className="text-xs text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
            {formatDateTime(info.getValue())}
          </span>
        ),
        size: 140
      },
      {
        header: 'Destinatario',
        accessorKey: 'destinatario_whatsapp',
        cell: ({ row }) => (
          <span className=" text-xs font-semibold text-slate-800 dark:text-slate-100">
            +{row.original.destinatario_whatsapp || '—'}
          </span>
        ),
        size: 140
      },
      {
        header: 'Mensaje',
        id: 'mensaje_info',
        accessorFn: (row) => `${row.titulo || ''} ${row.contenido_snapshot || row.mensaje || ''}`,
        cell: ({ row }) => (
          <div className="flex flex-col max-w-[340px]">
            <span className="font-medium text-slate-800 dark:text-slate-100 truncate">
              {row.original.titulo}
            </span>
            <span
              className="text-xs text-slate-500 dark:text-slate-400 truncate"
              title={row.original.contenido_snapshot || row.original.mensaje}
            >
              {row.original.contenido_snapshot || row.original.mensaje}
            </span>
          </div>
        ),
        size: 320
      },
      {
        header: 'Estado',
        accessorKey: 'estado_envio',
        cell: ({ row }) => {
          const estado = row.original.estado_envio || 'PENDIENTE'
          const badgeClass = ENVIO_BADGE_MAP[estado] || ENVIO_BADGE_MAP.PENDIENTE
          return (
            <div className="flex flex-col items-center gap-1">
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${badgeClass}`}>
                {estado}
              </span>
              {estado === 'FALLIDO' && row.original.error_resumen && (
                <span
                  className="text-[10px] text-red-600 dark:text-red-400 max-w-[160px] truncate"
                  title={row.original.error_resumen}
                >
                  {row.original.error_resumen}
                </span>
              )}
            </div>
          )
        },
        size: 150,
        enableColumnFilter: false
      },
      {
        header: 'Intentos',
        accessorKey: 'numero_intento',
        cell: (info) => (
          <div className="text-center  text-xs text-slate-600 dark:text-slate-300">
            {info.getValue() ?? 0}
          </div>
        ),
        size: 80,
        enableColumnFilter: false
      },
      {
        header: 'Acciones',
        id: 'acciones_envio',
        cell: ({ row }) => {
          const e = row.original
          const canRetry = ['FALLIDO', 'PENDIENTE'].includes(e.estado_envio)
          const canCancel = e.estado_envio === 'PENDIENTE'
          const canSync = ['ENVIADO', 'ENTREGADO'].includes(e.estado_envio) && Boolean(e.proveedor_referencia)
          return (
            <ActionCell>
              <ViewRowButton onClick={() => setEnvioDetalle(e)} title="Ver detalle del envío" />

              {canRetry && (
                <button
                  type="button"
                  onClick={() => handleReintentarEnvio(e)}
                  disabled={!canEnviar}
                  title={canEnviar ? 'Reintentar envío' : 'Sin permiso'}
                  className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/40 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ArrowPathIcon className="h-4 w-4" />
                </button>
              )}

              {canSync && (
                <button
                  type="button"
                  onClick={() => handleSincronizarEnvio(e)}
                  disabled={!canEnviar}
                  title="Consultar estado en Evolution API"
                  className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ArrowPathIcon className="h-4 w-4" />
                </button>
              )}

              {canCancel && (
                <button
                  type="button"
                  onClick={() => handleCancelarEnvio(e)}
                  disabled={!canEnviar}
                  title={canEnviar ? 'Cancelar envío pendiente' : 'Sin permiso'}
                  className="p-1.5 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <XMarkIcon className="h-4 w-4" />
                </button>
              )}
            </ActionCell>
          )
        },
        size: 130,
        enableColumnFilter: false
      }
    ],
    [canEnviar, handleReintentarEnvio, handleCancelarEnvio, handleSincronizarEnvio]
  )

  const activeCount = activeSection === 'instancias' ? filteredConfigs.length : filteredEnvios.length

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="Comunicaciones WhatsApp"
        subtitle={`${configs.length} ${configs.length === 1 ? 'instancia registrada' : 'instancias registradas'} · Evolution API`}
        leftActions={
          <Link
            to="/configuracion"
            className="p-2 -ml-1 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Volver a Configuración"
          >
            <ArrowLeftIcon className="h-5 w-5" />
          </Link>
        }
        actions={
          <>
            <RefreshButton
              onClick={handleRefresh}
              loading={isLoading}
              title="Actualizar instancias y envíos WhatsApp"
            />

            <ExportExcelButton
              onClick={handleExport}
              disabled={isLoading || activeCount === 0}
              label="Excel"
              title="Exportar listado a Excel"
            />

            {canEnviar && (
              <ToolbarActionButton
                variant="outline"
                size="sm"
                icon={PaperAirplaneIcon}
                onClick={() => setTestModalOpen(true)}
                label="Probar Envío"
                title="Enviar mensaje de prueba por WhatsApp"
              />
            )}

            {canConfigurar && (
              <NewButton
                onClick={handleOpenNew}
                label="Nueva Instancia"
                title="Registrar nueva instancia Evolution API"
              />
            )}
          </>
        }
      />

      {/* Selector de sección: Instancias vs Monitor de Envíos */}
      {!isModalOpen && (
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setActiveSection('instancias')}
            className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${activeSection === 'instancias'
                ? 'bg-white dark:bg-slate-900 text-[#01a59c] dark:text-teal-400 shadow-sm'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
              }`}
          >
            Instancias y Plantillas ({configs.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('envios')}
            className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${activeSection === 'envios'
                ? 'bg-white dark:bg-slate-900 text-[#01a59c] dark:text-teal-400 shadow-sm'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
              }`}
          >
            Monitor de Envíos ({envios.length})
          </button>
        </div>
      )}

      {activeSection === 'instancias' ? (
        <>
          {!isModalOpen && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              {/* Selector de Estado */}
              <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 w-full sm:w-auto">
                {[
                  { id: 'todos', label: 'Todas' },
                  { id: 'activos', label: 'Activas' },
                  { id: 'inactivos', label: 'Inactivas' }
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setEstadoFiltro(f.id)}
                    className={`flex-1 sm:flex-none px-3 py-1.5 text-xs font-bold rounded-md transition-all cursor-pointer ${estadoFiltro === f.id
                        ? f.id === 'inactivos'
                          ? 'bg-rose-600 text-white shadow-sm'
                          : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-white shadow-sm'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
                      }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {/* Input Buscador */}
              <div className="relative w-full sm:w-80">
                <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Buscar por instancia, URL, empresa..."
                  value={busqConfig}
                  onChange={(e) => setBusqConfig(e.target.value)}
                  className="w-full pl-9 pr-4 py-1.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-[#01a59c] focus:bg-white dark:focus:bg-slate-900 outline-none text-xs dark:text-white transition-all"
                />
              </div>
            </div>
          )}

          {isModalOpen ? (
            <ComunicacionConfigModal
              isOpen={isModalOpen}
              onClose={() => {
                setModalOpen(false)
                setConfigEdit(null)
              }}
              onSave={handleSaveModal}
              config={configEdit}
              empresas={empresas}
              sucursales={sucursales}
              saving={saving}
              variant="inline"
            />
          ) : (
            <DataTable
              data={filteredConfigs}
              columns={configColumns}
              pagination={true}
              loading={isLoading}
              emptyMessage={
                estadoFiltro === 'inactivos'
                  ? 'No hay instancias inactivas registradas.'
                  : 'No hay instancias de WhatsApp configuradas.'
              }
            />
          )}
        </>
      ) : (
        <div className="space-y-5">
          <KpiSummary items={kpiItems} />

          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
              <div className="w-full sm:w-60">
                <SearchableSelect
                  options={ENVIO_STATUS_OPTIONS}
                  value={estadoEnvioFiltro}
                  onChange={setEstadoEnvioFiltro}
                  allowEmpty={false}
                  placeholder="Filtrar por estado..."
                />
              </div>

              <div className="relative w-full sm:w-80">
                <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Buscar por teléfono, mensaje o error..."
                  value={busqEnvio}
                  onChange={(e) => setBusqEnvio(e.target.value)}
                  className="w-full pl-9 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-[#01a59c] focus:bg-white dark:focus:bg-slate-900 outline-none text-xs dark:text-white transition-all"
                />
              </div>
            </div>

            {canEnviar && (
              <div className="flex items-center gap-2 flex-wrap justify-end">
                <Button
                  variant="outline"
                  size="sm"
                  icon={PlayIcon}
                  loading={queueBusy}
                  onClick={handleProcesarCola}
                  title="Despachar mensajes pendientes en cola"
                >
                  Procesar Cola
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  icon={ArrowPathIcon}
                  loading={queueBusy}
                  onClick={handleSincronizarPendientes}
                  title="Sincronizar ticks de entrega/lectura con Evolution API"
                >
                  Sincronizar Ticks
                </Button>
              </div>
            )}
          </div>

          <DataTable
            data={filteredEnvios}
            columns={envioColumns}
            pagination={true}
            loading={isLoading}
            emptyMessage="No se encontraron envíos WhatsApp con los filtros actuales."
          />
        </div>
      )}

      {/* Modal centrado de prueba de envío */}
      <EnviarPruebaWhatsappModal
        isOpen={isTestModalOpen}
        onClose={() => setTestModalOpen(false)}
        onSent={loadData}
        configs={configs}
        resolveAlcance={resolveAlcance}
      />

      {/* Modal centrado de detalle de envío */}
      <Modal
        isOpen={Boolean(envioDetalle)}
        onClose={() => setEnvioDetalle(null)}
        title="Detalle del Envío WhatsApp"
        subtitle={envioDetalle ? `Destinatario: +${envioDetalle.destinatario_whatsapp || '—'}` : ''}
        size="lg"
        variant="modal"
        hideConfirm={true}
        cancelText="Cerrar"
      >
        {envioDetalle && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Estado actual</span>
                <span className="font-bold text-slate-800 dark:text-white">{envioDetalle.estado_envio}</span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Intentos</span>
                <span className="font-bold text-slate-800 dark:text-white">{envioDetalle.numero_intento || 0}</span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Creado</span>
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {formatDateTime(envioDetalle.created_at)}
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Enviado</span>
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {formatDateTime(envioDetalle.fecha_envio)}
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Entregado</span>
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {formatDateTime(envioDetalle.fecha_entrega)}
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Leído</span>
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {formatDateTime(envioDetalle.fecha_lectura)}
                </span>
              </div>
            </div>

            {envioDetalle.proveedor_referencia && (
              <div className="text-xs">
                <span className="text-slate-500 dark:text-slate-400 block">ID Referencia Evolution API</span>
                <span className=" text-slate-700 dark:text-slate-300 break-all">
                  {envioDetalle.proveedor_referencia}
                </span>
              </div>
            )}

            <div>
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                Contenido del mensaje
              </span>
              <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100 whitespace-pre-wrap">
                {envioDetalle.contenido_snapshot || envioDetalle.mensaje}
              </div>
            </div>

            {envioDetalle.error_resumen && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/50 text-xs text-red-700 dark:text-red-300">
                <p className="font-bold">
                  Error ({envioDetalle.error_codigo || 'EVOLUTION_ERROR'}):
                </p>
                <p className="mt-0.5">{envioDetalle.error_resumen}</p>
              </div>
            )}
          </div>
        )}
      </Modal>

      <ModalConfirmacion
        isOpen={Boolean(confirmAction)}
        onClose={() => !confirmLoading && setConfirmAction(null)}
        onConfirm={ejecutarConfirmAction}
        isLoading={confirmLoading}
        variant="danger"
        title={confirmAction?.title}
        confirmText={confirmAction?.confirmText}
        message={confirmAction?.message}
      />
    </div>
  )
}
