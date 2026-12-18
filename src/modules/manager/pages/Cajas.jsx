import { useEffect, useState, useCallback, useMemo } from 'react'
import {
  MagnifyingGlassIcon,
  PencilIcon,
  TrashIcon,
  ArrowLeftIcon,
  ArchiveBoxIcon,
  DocumentDuplicateIcon,
  TableCellsIcon,
  Squares2X2Icon,
  ExclamationTriangleIcon,
  ArrowPathIcon
} from '@heroicons/react/24/outline'
import { Link } from 'react-router-dom'
import { cajaController } from '../controllers/caja.js'
import { sucursalController } from '../controllers/sucursal.js'
import { exportToExcel } from '../../../utils/exportExcel.js'
import { toast } from '../../../utils/toast.js'
import Modal from '../../../components/ui/Modal.jsx'
import CajaModal from '../components/CajaModal.jsx'
import PageHeader from '../../../components/ui/PageHeader.jsx'
import { DataTable } from '../../../components/ui/DataTable.jsx'
import {
  RefreshButton,
  NewButton,
  ExportExcelButton,
  ActionCell,
  EditRowButton,
  DeleteRowButton,
  ReactivateRowButton
} from '../../../components/ui/ActionButtons.jsx'
import Can from '../../../components/ui/Can.jsx'
import { useAuthStore } from '../../../store/useAuthStore.js'
import { useRefresh } from '../../../hooks/useRefresh.js'

export function Cajas() {
  const [cajas, setCajas] = useState([])
  const [tiposComprobante, setTiposComprobante] = useState({})
  const [usuariosMap, setUsuariosMap] = useState({})
  const [sucursalesMap, setSucursalesMap] = useState({})
  const [loading, setLoading] = useState(true)
  const [busq, setBusq] = useState('')
  const [estadoFiltro, setEstadoFiltro] = useState('todos') // 'todos' | 'activos' | 'inactivos'
  const [viewMode, setViewMode] = useState('cards') // 'cards' (agrupado) | 'table'

  // Modal inline de creación/gestión
  const [isModalOpen, setModalOpen] = useState(false)
  const [cajaEdit, setCajaEdit] = useState(null)
  const [cajaGrupoEdit, setCajaGrupoEdit] = useState(null)

  // Modal centrado de confirmación (serie individual o caja completa)
  const [confirmTarget, setConfirmTarget] = useState(null) // { mode: 'serie' | 'grupo', item, activo }
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false)

  const { user } = useAuthStore()
  const branchId = user?.active_acceso?.branch_id

  const loadData = useCallback(async () => {
    setLoading(true)
    const [resCajas, resTipos, resUsers, resSucursales] = await Promise.all([
      cajaController.getAll(),
      cajaController.getTiposComprobante(),
      cajaController.getUsuarios(),
      sucursalController.getAll().catch(() => ({ success: false, data: [] }))
    ])

    if (resCajas.success) {
      setCajas(resCajas.data)
    } else {
      toast.error('Error al cargar las cajas', resCajas.error)
    }

    if (resTipos.success && Array.isArray(resTipos.data)) {
      const mapaTipos = {}
      resTipos.data.forEach((t) => {
        mapaTipos[t.id] = t.descripcion || t.abreviatura || t.id
      })
      setTiposComprobante(mapaTipos)
    }

    if (resUsers.success && Array.isArray(resUsers.data)) {
      const mapaUsers = {}
      resUsers.data.forEach((u) => {
        mapaUsers[u.id] = u.nombre_completo || u.nombre || u.usuario
      })
      setUsuariosMap(mapaUsers)
    }

    if (resSucursales.success && Array.isArray(resSucursales.data)) {
      const mapaSuc = {}
      resSucursales.data.forEach((s) => {
        mapaSuc[s.id] = s.sucursal_nombre || s.nombre_comercial || s.razon_social
      })
      setSucursalesMap(mapaSuc)
    }

    setLoading(false)
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData, branchId])

  const { isLoading, handleRefresh } = useRefresh(loadData, loading)

  const handleBusq = (e) => setBusq(e.target.value)

  // Agrupación completa por (branch_id, identificador_caja) antes de filtrar por estado de caja
  const allGroupedCajas = useMemo(() => {
    const groups = {}
    cajas.forEach((item) => {
      const branchKey = item.branch_id || 'sin-branch'
      const idenKey = item.identificador_caja || `sin-id-${item.nombre}`
      const key = `${branchKey}::${idenKey}`
      if (!groups[key]) {
        groups[key] = {
          groupKey: key,
          identificador_caja: item.identificador_caja || 'S/N',
          nombre: item.nombre,
          tipo_caja: item.tipo_caja || 'ADMINISTRATIVA',
          branch_id: item.branch_id,
          sucursal_nombre: item.branch_id ? (sucursalesMap[item.branch_id] || '') : '',
          usuario_id: item.usuario_id,
          usuarios_asignados: [],
          series: []
        }
      }
      if (item.usuario_id && !groups[key].usuario_id) {
        groups[key].usuario_id = item.usuario_id
      }
      const itemUsers = Array.isArray(item.usuarios_asignados)
        ? item.usuarios_asignados.filter(Boolean).map(String)
        : (item.usuario_id ? [String(item.usuario_id)] : [])
      itemUsers.forEach((uid) => {
        if (!groups[key].usuarios_asignados.includes(uid)) {
          groups[key].usuarios_asignados.push(uid)
        }
      })
      if (!groups[key].sucursal_nombre && item.branch_id && sucursalesMap[item.branch_id]) {
        groups[key].sucursal_nombre = sucursalesMap[item.branch_id]
      }
      groups[key].series.push(item)
    })

    return Object.values(groups).map((g) => ({
      ...g,
      activo: g.series.some((s) => s.activo)
    }))
  }, [cajas, sucursalesMap])

  // Filtrado por estado de caja y texto
  const groupedCajas = useMemo(() => {
    let items = allGroupedCajas

    if (estadoFiltro === 'activos') {
      items = items.filter((g) => g.activo)
    } else if (estadoFiltro === 'inactivos') {
      items = items.filter((g) => !g.activo)
    }

    if (busq.trim()) {
      const q = busq.toLowerCase().trim()
      items = items.filter(
        (g) =>
          g.nombre?.toLowerCase().includes(q) ||
          g.identificador_caja?.toLowerCase().includes(q) ||
          g.tipo_caja?.toLowerCase().includes(q) ||
          g.sucursal_nombre?.toLowerCase().includes(q) ||
          g.usuarios_asignados.some((uid) => usuariosMap[uid]?.toLowerCase().includes(q)) ||
          g.series.some((s) => s.serie?.toLowerCase().includes(q))
      )
    }

    return items
  }, [allGroupedCajas, estadoFiltro, busq, usuariosMap])

  const handleExport = () => {
    const data = groupedCajas.flatMap((g) =>
      g.series.map((c) => ({
        'ID Caja': c.identificador_caja || '-',
        Nombre: c.nombre,
        Tipo: c.tipo_caja,
        Sucursal: g.sucursal_nombre || '-',
        'Usuarios Asignados': g.usuarios_asignados.length > 0
          ? g.usuarios_asignados.map((uid) => usuariosMap[uid] || uid).join(', ')
          : 'Disponible para todos',
        'Tipo Comprobante': tiposComprobante[c.tipo_comprobante_id] || c.tipo_comprobante_id || '-',
        Serie: c.serie,
        Correlativo: String(c.correlativo ?? 0).padStart(8, '0'),
        Estado: c.activo ? 'Activo' : 'Inactivo'
      }))
    )
    exportToExcel(data, 'cajas_series', 'Cajas_Series')
    toast.success('Archivo descargado', 'El listado de cajas y series se exportó correctamente a Excel.')
  }

  const handleOpenNew = () => {
    setCajaEdit(null)
    setCajaGrupoEdit(null)
    setModalOpen(true)
  }

  const handleOpenEditSerie = (serie) => {
    setCajaGrupoEdit(null)
    setCajaEdit(serie)
    setModalOpen(true)
  }

  const handleOpenManageGrupo = (grupo) => {
    setCajaEdit(null)
    setCajaGrupoEdit(grupo)
    setModalOpen(true)
  }

  const handleSolicitarEstadoSerie = (serie, activo) => {
    setConfirmTarget({ mode: 'serie', item: serie, activo })
  }

  const handleSolicitarEstadoGrupo = (grupo, activo) => {
    setConfirmTarget({ mode: 'grupo', item: grupo, activo })
  }

  const handleConfirmarCambioEstado = async () => {
    if (!confirmTarget) return
    setIsUpdatingStatus(true)

    if (confirmTarget.mode === 'serie') {
      const serie = confirmTarget.item
      const res = confirmTarget.activo
        ? await cajaController.update(serie.id, { activo: true })
        : await cajaController.delete(serie.id)
      setIsUpdatingStatus(false)

      if (res.success) {
        toast.success(
          confirmTarget.activo ? 'Serie reactivada' : 'Serie inactivada',
          confirmTarget.activo
            ? `La serie ${serie.serie} volvió a estar activa.`
            : `La serie ${serie.serie} fue dada de baja correctamente.`
        )
        setConfirmTarget(null)
        loadData()
      } else {
        toast.error('Error al actualizar serie', res.error || 'No se pudo cambiar el estado de la serie.')
      }
      return
    }

    const grupo = confirmTarget.item
    const res = await cajaController.cambiarEstadoGrupo({
      identificador_caja: grupo.identificador_caja,
      branch_id: grupo.branch_id,
      series_ids: grupo.series.map((s) => s.id),
      activo: confirmTarget.activo
    })
    setIsUpdatingStatus(false)

    if (res.success) {
      toast.success(
        confirmTarget.activo ? 'Caja reactivada' : 'Caja inactivada',
        res.message ||
        (confirmTarget.activo
          ? `Se reactivaron todas las series de la caja ${grupo.identificador_caja}.`
          : `Se inactivaron todas las series de la caja ${grupo.identificador_caja}.`)
      )
      setConfirmTarget(null)
      loadData()
    } else {
      toast.error(
        confirmTarget.activo ? 'Error al reactivar caja' : 'Error al inactivar caja',
        res.error || 'No se pudo cambiar el estado de la caja.'
      )
    }
  }

  // Columnas para la vista de tabla agrupada
  const tableColumns = useMemo(
    () => [
      {
        header: 'Caja / Identificador',
        accessorKey: 'identificador_caja',
        cell: ({ row }) => {
          const item = row.original
          const usuarioNombre = item.usuarios_asignados?.length > 0
            ? item.usuarios_asignados.map((uid) => usuariosMap[uid] || 'Usuario').join(', ')
            : null
          return (
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-teal-50 dark:bg-teal-950/40 text-[#01a59c] flex items-center justify-center font-bold text-xs tracking-wider border border-teal-100 dark:border-teal-800/40 shrink-0">
                {item.identificador_caja}
              </div>
              <div>
                <div className="font-semibold text-slate-800 dark:text-white flex items-center gap-2">
                  {item.nombre}
                  <span className="text-[10px] font-medium tracking-wide uppercase px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {item.tipo_caja}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5 flex-wrap">
                  {item.sucursal_nombre && (
                    <>
                      <span className="text-slate-600 dark:text-slate-300 font-medium">{item.sucursal_nombre}</span>
                      <span>•</span>
                    </>
                  )}
                  <span>
                    {item.series.length} doc{item.series.length > 1 ? 's' : ''}
                  </span>
                  <span>•</span>
                  <span
                    className={
                      usuarioNombre ? 'text-indigo-600 dark:text-indigo-400 font-medium' : 'text-slate-400 italic'
                    }
                  >
                    {usuarioNombre ? `Asignada a: ${usuarioNombre}` : 'Sin usuario asignado'}
                  </span>
                </div>
              </div>
            </div>
          )
        }
      },
      {
        header: 'Series y Correlativos Autorizados',
        id: 'series_correlativos',
        cell: ({ row }) => {
          const item = row.original
          return (
            <div className="flex flex-wrap gap-2 py-1">
              {item.series.map((s) => {
                const nombreDoc = tiposComprobante[s.tipo_comprobante_id] || s.tipo_comprobante_id || 'DOC'
                return (
                  <div
                    key={s.id}
                    className={`inline-flex items-center gap-2 border rounded-lg px-2.5 py-1 text-xs shadow-2xs ${s.activo
                        ? 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700/80'
                        : 'bg-slate-100/60 dark:bg-slate-900/40 border-slate-200/60 dark:border-slate-800 opacity-60'
                      }`}
                  >
                    <span className="font-semibold text-blue-700 dark:text-blue-400 uppercase tracking-wider">
                      {s.serie}
                    </span>
                    <span className="text-slate-400  text-[11px]">
                      N° {String(s.correlativo ?? 0).padStart(8, '0')}
                    </span>
                    <span
                      className="text-[10px] bg-slate-200/70 dark:bg-slate-700 text-slate-600 dark:text-slate-300 px-1.5 py-0.5 rounded"
                      title={nombreDoc}
                    >
                      {s.tipo_comprobante_id}
                    </span>
                    {!s.activo && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300">
                        Inactiva
                      </span>
                    )}
                    <div className="flex items-center ml-1 border-l border-slate-200 dark:border-slate-700 pl-1.5 gap-1">
                      <Can I="editar" a="caja">
                        <button
                          type="button"
                          onClick={() => handleOpenEditSerie(s)}
                          className="text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors p-0.5 cursor-pointer"
                          title={`Editar serie ${s.serie}`}
                        >
                          <PencilIcon className="h-3.5 w-3.5" />
                        </button>
                      </Can>
                      {s.activo ? (
                        <Can I="eliminar" a="caja">
                          <button
                            type="button"
                            onClick={() => handleSolicitarEstadoSerie(s, false)}
                            className="text-slate-400 hover:text-red-600 dark:hover:text-red-400 transition-colors p-0.5 cursor-pointer"
                            title={`Inactivar serie ${s.serie}`}
                          >
                            <TrashIcon className="h-3.5 w-3.5" />
                          </button>
                        </Can>
                      ) : (
                        <Can I="editar" a="caja">
                          <button
                            type="button"
                            onClick={() => handleSolicitarEstadoSerie(s, true)}
                            className="text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors p-0.5 cursor-pointer"
                            title={`Reactivar serie ${s.serie}`}
                          >
                            <ArrowPathIcon className="h-3.5 w-3.5" />
                          </button>
                        </Can>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )
        }
      },
      {
        header: 'Estado',
        id: 'estado',
        cell: ({ row }) => {
          const isActive = row.original.activo
          return (
            <div className="flex justify-center">
              <span className={isActive ? 'badge-green' : 'badge-gray'}>
                {isActive ? 'Activa' : 'Inactiva'}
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
          const grupo = row.original
          return (
            <ActionCell>
              <Can
                I="editar"
                a="caja"
                fallback={
                  <button
                    disabled
                    className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed"
                    title="Sin permiso"
                  >
                    <PencilIcon className="h-4 w-4" />
                  </button>
                }
              >
                <EditRowButton
                  onClick={() => handleOpenManageGrupo(grupo)}
                  title="Gestionar caja y sus series"
                />
              </Can>

              {grupo.activo ? (
                <Can
                  I="eliminar"
                  a="caja"
                  fallback={
                    <button
                      disabled
                      className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed"
                      title="Sin permiso"
                    >
                      <TrashIcon className="h-4 w-4" />
                    </button>
                  }
                >
                  <DeleteRowButton
                    onClick={() => handleSolicitarEstadoGrupo(grupo, false)}
                    title="Inactivar caja y todas sus series"
                  />
                </Can>
              ) : (
                <Can I="editar" a="caja">
                  <ReactivateRowButton
                    onClick={() => handleSolicitarEstadoGrupo(grupo, true)}
                    title="Reactivar caja y todas sus series"
                  />
                </Can>
              )}
            </ActionCell>
          )
        },
        size: 110,
        enableColumnFilter: false
      }
    ],
    [tiposComprobante, usuariosMap]
  )

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="Cajas, Series y Correlativos"
        subtitle={`${allGroupedCajas.length} ${allGroupedCajas.length === 1 ? 'caja registrada' : 'cajas registradas'} en el sistema`}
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
            <RefreshButton onClick={handleRefresh} loading={isLoading} title="Actualizar cajas y series" />
            <ExportExcelButton
              onClick={handleExport}
              disabled={isLoading || groupedCajas.length === 0}
              label="Excel"
              title="Exportar listado de cajas y series a Excel"
            />
            <Can I="crear" a="caja">
              <NewButton onClick={handleOpenNew} label="Nueva Caja" title="Registrar nueva Caja" />
            </Can>
          </>
        }
      />

      {/* Barra de búsqueda, selector de estado y modo de vista */}
      {!isModalOpen && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3 w-full sm:w-auto flex-wrap">
            {/* Selector de Estado */}
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
              {[
                { id: 'todos', label: 'Todas' },
                { id: 'activos', label: 'Activas' },
                { id: 'inactivos', label: 'Inactivas' }
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setEstadoFiltro(f.id)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all cursor-pointer ${estadoFiltro === f.id
                      ? f.id === 'inactivos'
                        ? 'bg-rose-600 text-white shadow-xs'
                        : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
                    }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* Selector de Vista */}
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`px-2.5 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${viewMode === 'cards'
                    ? 'bg-white dark:bg-slate-900 text-[#01a59c] dark:text-teal-400 shadow-xs'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                title="Vista de Cajas Agrupadas"
              >
                <Squares2X2Icon className="h-4 w-4" />
                <span className="hidden md:inline">Cajas</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`px-2.5 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${viewMode === 'table'
                    ? 'bg-white dark:bg-slate-900 text-[#01a59c] dark:text-teal-400 shadow-xs'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                title="Vista en Tabla"
              >
                <TableCellsIcon className="h-4 w-4" />
                <span className="hidden md:inline">Tabla</span>
              </button>
            </div>
          </div>

          {/* Input Buscador */}
          <div className="relative w-full sm:w-80">
            <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar por caja, sucursal o serie..."
              value={busq}
              onChange={handleBusq}
              className="w-full pl-9 pr-4 py-1.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-[#01a59c] focus:bg-white dark:focus:bg-slate-900 outline-none text-xs dark:text-white transition-all"
            />
          </div>
        </div>
      )}

      {/* Contenido Principal: Panel Inline, Vista Tarjetas o DataTable directo */}
      {isModalOpen ? (
        <CajaModal
          isOpen={isModalOpen}
          onClose={() => {
            setModalOpen(false)
            setCajaEdit(null)
            setCajaGrupoEdit(null)
          }}
          caja={cajaEdit}
          cajaGrupo={cajaGrupoEdit}
          onSave={loadData}
          variant="inline"
        />
      ) : viewMode === 'table' ? (
        <DataTable
          data={groupedCajas}
          columns={tableColumns}
          pagination={true}
          loading={isLoading}
          emptyMessage={
            estadoFiltro === 'inactivos'
              ? 'No hay cajas inactivas registradas.'
              : 'No se encontraron cajas registradas.'
          }
        />
      ) : isLoading ? (
        <div className="py-16 text-center text-slate-400 dark:text-slate-500">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-[#01a59c] mb-3" />
          <p className="text-sm">Cargando cajas y series...</p>
        </div>
      ) : groupedCajas.length === 0 ? (
        <div className="p-12 text-center text-slate-400 dark:text-slate-500">
          <ArchiveBoxIcon className="h-12 w-12 mx-auto stroke-1 mb-3 text-slate-300 dark:text-slate-600" />
          <p className="text-base font-medium text-slate-600 dark:text-slate-300">
            {estadoFiltro === 'inactivos'
              ? 'No hay cajas inactivas registradas'
              : 'No se encontraron cajas registradas'}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Crea una nueva caja para configurar sus comprobantes y series.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {groupedCajas.map((grupo) => {
            const tieneActivo = grupo.activo
            return (
              <div
                key={grupo.groupKey}
                className={`bg-white dark:bg-slate-900 rounded-2xl border shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between overflow-hidden ${tieneActivo
                    ? 'border-slate-200/70 dark:border-slate-800/70'
                    : 'border-slate-200/60 dark:border-slate-800/50 opacity-85'
                  }`}
              >
                {/* Cabecera de la Tarjeta */}
                <div className="p-5 border-b border-slate-100 dark:border-slate-800/80">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-11 w-11 rounded-xl bg-teal-50 dark:bg-teal-950/40 text-[#01a59c] flex items-center justify-center font-bold text-sm tracking-wider border border-teal-100 dark:border-teal-800/40 shrink-0">
                        {grupo.identificador_caja}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-semibold text-slate-900 dark:text-white text-base truncate">
                          {grupo.nombre}
                        </h3>
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          <span className="text-[10px] font-semibold tracking-wide uppercase px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {grupo.tipo_caja}
                          </span>
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${tieneActivo
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400'
                                : 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400'
                              }`}
                          >
                            {tieneActivo ? 'Activa' : 'Inactiva'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Acciones de la Caja completa */}
                    <ActionCell className="shrink-0">
                      <Can I="editar" a="caja">
                        <EditRowButton
                          onClick={() => handleOpenManageGrupo(grupo)}
                          title="Gestionar caja y sus series"
                        />
                      </Can>
                      {tieneActivo ? (
                        <Can I="eliminar" a="caja">
                          <DeleteRowButton
                            onClick={() => handleSolicitarEstadoGrupo(grupo, false)}
                            title="Inactivar caja y todas sus series"
                          />
                        </Can>
                      ) : (
                        <Can I="editar" a="caja">
                          <ReactivateRowButton
                            onClick={() => handleSolicitarEstadoGrupo(grupo, true)}
                            title="Reactivar caja y todas sus series"
                          />
                        </Can>
                      )}
                    </ActionCell>
                  </div>

                  {grupo.sucursal_nombre && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 truncate">
                      Sucursal: <span className="font-medium text-slate-700 dark:text-slate-300">{grupo.sucursal_nombre}</span>
                    </p>
                  )}
                </div>

                {/* Lista de Series y Correlativos */}
                <div className="p-5 flex-1 space-y-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    <span className="flex items-center gap-1.5">
                      <DocumentDuplicateIcon className="h-4 w-4" />
                      Series y Correlativos
                    </span>
                    <span className="text-[11px] font-normal lowercase bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                      {grupo.series.length} doc{grupo.series.length > 1 ? 's' : ''}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {grupo.series.map((s) => {
                      const desc = tiposComprobante[s.tipo_comprobante_id] || s.tipo_comprobante_id || 'Comprobante'
                      return (
                        <div
                          key={s.id}
                          className={`flex items-center justify-between p-2.5 rounded-xl border transition-colors ${s.activo
                              ? 'bg-slate-50 dark:bg-slate-800/50 border-slate-100 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                              : 'bg-slate-100/60 dark:bg-slate-900/40 border-slate-200/60 dark:border-slate-800/60 opacity-60'
                            }`}
                        >
                          <div className="min-w-0 pr-2">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-sm tracking-wide text-blue-600 dark:text-blue-400">
                                {s.serie}
                              </span>
                              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                                {s.tipo_comprobante_id}
                              </span>
                              {!s.activo && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300">
                                  Inactiva
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5" title={desc}>
                              {desc}
                            </p>
                          </div>

                          <div className="flex items-center gap-3">
                            <div className="text-right">
                              <div className="text-xs  font-medium text-slate-800 dark:text-slate-200">
                                {String(s.correlativo ?? 0).padStart(8, '0')}
                              </div>
                              <span className="text-[10px] text-slate-400 block -mt-0.5">correlativo</span>
                            </div>

                            <div className="flex items-center gap-1 border-l border-slate-200 dark:border-slate-700 pl-2">
                              <Can I="editar" a="caja">
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditSerie(s)}
                                  className="p-1 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 rounded hover:bg-white dark:hover:bg-slate-700 transition-colors cursor-pointer"
                                  title="Editar serie"
                                >
                                  <PencilIcon className="h-4 w-4" />
                                </button>
                              </Can>
                              {s.activo ? (
                                <Can I="eliminar" a="caja">
                                  <button
                                    type="button"
                                    onClick={() => handleSolicitarEstadoSerie(s, false)}
                                    className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded hover:bg-white dark:hover:bg-slate-700 transition-colors cursor-pointer"
                                    title="Inactivar serie"
                                  >
                                    <TrashIcon className="h-4 w-4" />
                                  </button>
                                </Can>
                              ) : (
                                <Can I="editar" a="caja">
                                  <button
                                    type="button"
                                    onClick={() => handleSolicitarEstadoSerie(s, true)}
                                    className="p-1 text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 rounded hover:bg-white dark:hover:bg-slate-700 transition-colors cursor-pointer"
                                    title="Reactivar serie"
                                  >
                                    <ArrowPathIcon className="h-4 w-4" />
                                  </button>
                                </Can>
                              )}
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Pie de Tarjeta */}
                <div className="px-5 py-3 bg-slate-50/70 dark:bg-slate-800/30 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-400">
                  <div className="flex items-center gap-1.5 truncate max-w-[65%]">
                    <span className="text-slate-400">Asignada:</span>
                    <span
                      className={`font-medium truncate ${grupo.usuarios_asignados?.length > 0
                          ? 'text-indigo-600 dark:text-indigo-400'
                          : 'text-slate-500 italic'
                        }`}
                      title={grupo.usuarios_asignados?.map((uid) => usuariosMap[uid] || uid).join(', ')}
                    >
                      {grupo.usuarios_asignados?.length > 0
                        ? grupo.usuarios_asignados.map((uid) => usuariosMap[uid] || 'Usuario').join(', ')
                        : 'Disponible'}
                    </span>
                  </div>
                  <span>
                    ID: <code className=" text-slate-500 dark:text-slate-400">{grupo.identificador_caja}</code>
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Modal centrado de confirmación (serie o caja completa) */}
      <Modal
        isOpen={Boolean(confirmTarget)}
        onClose={() => {
          if (!isUpdatingStatus) setConfirmTarget(null)
        }}
        variant="modal"
        title={
          confirmTarget?.mode === 'grupo'
            ? confirmTarget.activo
              ? 'Confirmar Reactivación de Caja'
              : 'Confirmar Suspensión de Caja'
            : confirmTarget?.activo
              ? 'Confirmar Reactivación de Serie'
              : 'Confirmar Suspensión de Serie de Facturación'
        }
        size="md"
        confirmText={
          isUpdatingStatus
            ? 'Procesando...'
            : confirmTarget?.activo
              ? 'Sí, reactivar'
              : 'Sí, suspender'
        }
        cancelText="Cancelar"
        isProcessing={isUpdatingStatus}
        onConfirm={handleConfirmarCambioEstado}
      >
        {confirmTarget && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 text-amber-600 dark:text-amber-400">
              <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-full shrink-0">
                <ExclamationTriangleIcon className="h-6 w-6" />
              </div>
              <div>
                <h4 className="font-semibold text-slate-900 dark:text-white">
                  {confirmTarget.mode === 'grupo'
                    ? confirmTarget.activo
                      ? `¿Reactivar la caja "${confirmTarget.item.nombre}"?`
                      : `¿Está seguro de suspender la caja "${confirmTarget.item.nombre}"?`
                    : confirmTarget.activo
                      ? `¿Reactivar la serie "${confirmTarget.item.serie}"?`
                      : `¿Está seguro de suspender la serie "${confirmTarget.item.serie}"?`}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  {confirmTarget.mode === 'grupo' ? (
                    confirmTarget.activo ? (
                      <>
                        Se reactivarán las <strong>{confirmTarget.item.series.length} serie(s)</strong> pertenecientes a la caja{' '}
                        <strong>{confirmTarget.item.identificador_caja}</strong> para que vuelva a estar operativa.
                      </>
                    ) : (
                      <>
                        Al inactivar la caja <strong>{confirmTarget.item.identificador_caja}</strong>, se darán de baja{' '}
                        <strong>todas sus {confirmTarget.item.series.length} serie(s) pertenecientes</strong> (
                        {confirmTarget.item.series.map((s) => s.serie).join(', ')}) y ya no podrá aperturarse ni emitir comprobantes.
                      </>
                    )
                  ) : confirmTarget.activo ? (
                    <>
                      La serie <strong>&quot;{confirmTarget.item.serie}&quot;</strong> (Comprobante:{' '}
                      {confirmTarget.item.tipo_comprobante_id}) de la caja{' '}
                      <strong>{confirmTarget.item.identificador_caja}</strong> volverá a estar disponible.
                    </>
                  ) : (
                    <>
                      La serie <strong>&quot;{confirmTarget.item.serie}&quot;</strong> (Comprobante:{' '}
                      {confirmTarget.item.tipo_comprobante_id}) de la caja{' '}
                      <strong>{confirmTarget.item.identificador_caja}</strong> será dada de baja y ya no estará disponible para emisión de comprobantes en los puntos de venta.
                    </>
                  )}
                </p>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
