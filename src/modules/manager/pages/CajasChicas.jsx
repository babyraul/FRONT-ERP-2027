import { useEffect, useState, useCallback, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeftIcon,
  ArchiveBoxIcon,
  MagnifyingGlassIcon,
  Squares2X2Icon,
  TableCellsIcon,
  ExclamationTriangleIcon,
  ShieldCheckIcon,
  TagIcon
} from '@heroicons/react/24/outline'
import PageHeader from '../../../components/ui/PageHeader.jsx'
import { DataTable } from '../../../components/ui/DataTable.jsx'
import Modal from '../../../components/ui/Modal.jsx'
import Can from '../../../components/ui/Can.jsx'
import {
  NewButton,
  RefreshButton,
  ExportExcelButton,
  ActionCell,
  EditRowButton,
  DeleteRowButton,
  ReactivateRowButton
} from '../../../components/ui/ActionButtons.jsx'
import { cajaChicaController } from '../../cajaChica/controllers/cajaChicaController.js'
import { sucursalController } from '../controllers/sucursal.js'
import CajaChicaManagerModal from '../components/CajaChicaManagerModal.jsx'
import CategoriaCajaChicaModal from '../../../modules/manager/components/CategoriaCajaChicaModal.jsx'
import { useAuthStore } from '../../../store/useAuthStore.js'
import { useRefresh } from '../../../hooks/useRefresh.js'
import { exportToExcel } from '../../../utils/exportExcel.js'
import { toast } from '../../../utils/toast.js'

export function CajasChicas() {
  const [tab, setTab] = useState('fondos') // 'fondos' | 'categorias'
  const [viewMode, setViewMode] = useState('cards') // 'cards' | 'table'
  const [estadoFiltro, setEstadoFiltro] = useState('todos') // 'todos' | 'activos' | 'inactivos'
  const [busq, setBusq] = useState('')

  const [cajas, setCajas] = useState([])
  const [categorias, setCategorias] = useState([])
  const [sucursalesMap, setSucursalesMap] = useState({})
  const [loading, setLoading] = useState(true)

  const [isCajaModalOpen, setIsCajaModalOpen] = useState(false)
  const [cajaEdit, setCajaEdit] = useState(null)

  const [isCatModalOpen, setIsCatModalOpen] = useState(false)
  const [catEdit, setCatEdit] = useState(null)

  const [confirmEstado, setConfirmEstado] = useState(null)
  const [isUpdating, setIsUpdating] = useState(false)

  const { user } = useAuthStore()
  const branchId = user?.active_acceso?.branch_id

  const loadData = useCallback(async () => {
    setLoading(true)
    const [resCajas, resCats, resSucursales] = await Promise.all([
      cajaChicaController.listarCajas({ solo_activas: false }),
      cajaChicaController.listarCategorias({ solo_activas: false }),
      sucursalController.getAll().catch(() => ({ success: false, data: [] }))
    ])

    if (resCajas.success) {
      setCajas(resCajas.data || [])
    } else {
      toast.error('Error al cargar cajas chicas', resCajas.message)
    }

    if (resCats.success) {
      setCategorias(resCats.data || [])
    } else {
      toast.error('Error al cargar categorías', resCats.message)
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

  const cajasFiltradas = useMemo(() => {
    let items = cajas
    if (estadoFiltro === 'activos') {
      items = items.filter((c) => c.activo !== false)
    } else if (estadoFiltro === 'inactivos') {
      items = items.filter((c) => c.activo === false)
    }

    if (busq.trim()) {
      const q = busq.toLowerCase().trim()
      items = items.filter((c) => {
        const sucNombre = c.sucursal_nombre || (c.branch_id ? sucursalesMap[c.branch_id] : '') || ''
        return (
          c.identificador_caja?.toLowerCase().includes(q) ||
          c.nombre?.toLowerCase().includes(q) ||
          c.responsable_nombre?.toLowerCase().includes(q) ||
          sucNombre.toLowerCase().includes(q)
        )
      })
    }
    return items
  }, [cajas, estadoFiltro, busq, sucursalesMap])

  const categoriasFiltradas = useMemo(() => {
    let items = categorias
    if (estadoFiltro === 'activos') {
      items = items.filter((c) => c.activo !== false)
    } else if (estadoFiltro === 'inactivos') {
      items = items.filter((c) => c.activo === false)
    }

    if (busq.trim()) {
      const q = busq.toLowerCase().trim()
      items = items.filter(
        (c) =>
          c.nombre?.toLowerCase().includes(q) ||
          c.descripcion?.toLowerCase().includes(q) ||
          c.empresa_nombre?.toLowerCase().includes(q)
      )
    }
    return items
  }, [categorias, estadoFiltro, busq])

  const handleConfirmToggle = async () => {
    if (!confirmEstado) return
    setIsUpdating(true)
    const { tipo, item, activo } = confirmEstado
    const res =
      tipo === 'caja'
        ? await cajaChicaController.ajustarFondoFijo(item.id, {
          activo,
          ...(item.branch_id ? { branch_id: item.branch_id } : {}),
          motivo: activo ? 'Reactivación administrativa desde Manager' : 'Inactivación administrativa desde Manager'
        })
        : await cajaChicaController.actualizarCategoria(item.id, { activo })
    setIsUpdating(false)

    if (res.success) {
      toast.success(activo ? 'Registro reactivado' : 'Registro inactivado', 'Estado actualizado correctamente.')
      setConfirmEstado(null)
      loadData()
    } else {
      toast.error('No se pudo actualizar estado', res.message)
    }
  }

  const handleExport = () => {
    if (tab === 'fondos') {
      const rows = cajasFiltradas.map((c) => ({
        Identificador: c.identificador_caja || '-',
        Nombre: c.nombre,
        Sucursal: c.sucursal_nombre || (c.branch_id ? sucursalesMap[c.branch_id] : '') || '-',
        Responsable: c.responsable_nombre || '-',
        Moneda: c.moneda_id || 'PEN',
        'Fondo Fijo': Number(c.monto_fondo_fijo || 0).toFixed(2),
        'Saldo Actual': Number(c.monto_actual || 0).toFixed(2),
        'Tope Gasto': Number(c.monto_maximo_gasto || 0).toFixed(2),
        'Mín. Sustento': Number(c.monto_minimo_sustento || 0).toFixed(2),
        '% Alerta': c.porcentaje_alerta_reposicion ?? 20,
        Estado: c.activo !== false ? 'Activa' : 'Inactiva'
      }))
      exportToExcel(rows, 'cajas_chicas_manager', 'CajasChicas')
      toast.success('Archivo descargado', 'El listado de cajas chicas se exportó correctamente a Excel.')
      return
    }

    const rows = categoriasFiltradas.map((c) => ({
      Orden: c.orden ?? 0,
      Categoría: c.nombre,
      Empresa: c.empresa_nombre || '-',
      Descripción: c.descripcion || '-',
      'Exige Sustento': c.requiere_sustento ? 'Sí' : 'Opcional',
      Estado: c.activo !== false ? 'Activa' : 'Inactiva'
    }))
    exportToExcel(rows, 'categorias_caja_chica', 'Categorias')
    toast.success('Archivo descargado', 'El catálogo de categorías se exportó correctamente a Excel.')
  }

  const fondosColumns = useMemo(
    () => [
      {
        header: 'Caja / Identificador',
        accessorKey: 'identificador_caja',
        cell: ({ row }) => {
          const c = row.original
          const sucNombre = c.sucursal_nombre || (c.branch_id ? sucursalesMap[c.branch_id] : '')
          return (
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-teal-50 dark:bg-teal-950/40 text-[#01a59c] flex items-center justify-center font-bold text-xs tracking-wider border border-teal-100 dark:border-teal-800/40 shrink-0">
                {c.identificador_caja || 'CC'}
              </div>
              <div>
                <div className="font-semibold text-slate-800 dark:text-white flex items-center gap-2">
                  {c.nombre}
                  <span className="text-[10px] font-medium tracking-wide uppercase px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {c.moneda_id || 'PEN'}
                  </span>
                  {c.sesion_abierta && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-teal-50 text-[#01a59c] dark:bg-teal-950/50 dark:text-teal-300">
                      Sesión abierta
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5 flex-wrap">
                  {sucNombre && (
                    <>
                      <span className="text-slate-600 dark:text-slate-300 font-medium">{sucNombre}</span>
                      <span>•</span>
                    </>
                  )}
                  <span>{c.responsable_nombre ? `Resp.: ${c.responsable_nombre}` : 'Sin responsable asignado'}</span>
                </div>
              </div>
            </div>
          )
        }
      },
      {
        header: 'Fondo Fijo y Saldo',
        accessorKey: 'monto_actual',
        cell: ({ row }) => {
          const c = row.original
          const symbol = c.moneda_id === 'USD' ? '$' : 'S/'
          return (
            <div className="space-y-0.5">
              <div className="text-xs font-mono font-bold text-[#01a59c]">
                Saldo: {symbol} {Number(c.monto_actual || 0).toFixed(2)}
              </div>
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                Fondo fijo: {symbol} {Number(c.monto_fondo_fijo || 0).toFixed(2)}
              </div>
            </div>
          )
        }
      },
      {
        id: 'politicas',
        header: 'Políticas',
        cell: ({ row }) => {
          const c = row.original
          const symbol = c.moneda_id === 'USD' ? '$' : 'S/'
          return (
            <div className="text-xs text-slate-600 dark:text-slate-300 space-y-0.5">
              <div>
                Tope máx.:{' '}
                <span className="font-mono font-medium">
                  {Number(c.monto_maximo_gasto || 0) > 0 ? `${symbol} ${Number(c.monto_maximo_gasto).toFixed(2)}` : 'Libre'}
                </span>
              </div>
              <div className="text-[11px] text-slate-400">
                Sustento:{' '}
                {Number(c.monto_minimo_sustento || 0) > 0
                  ? `≥ ${symbol} ${Number(c.monto_minimo_sustento).toFixed(2)}`
                  : 'Opcional'}{' '}
                · Alerta: {c.porcentaje_alerta_reposicion ?? 20}%
              </div>
            </div>
          )
        }
      },
      {
        header: 'Estado',
        accessorKey: 'activo',
        cell: ({ row }) => {
          const isActive = row.original.activo !== false
          return (
            <div className="flex justify-center">
              <span className={isActive ? 'badge-green' : 'badge-gray'}>{isActive ? 'Activa' : 'Inactiva'}</span>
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
          const tieneAbierta = Boolean(c.sesion_abierta)
          return (
            <ActionCell>
              <Can I="administrar" a="caja_chica">
                <EditRowButton
                  onClick={() => {
                    setCajaEdit(c)
                    setIsCajaModalOpen(true)
                  }}
                  title="Editar caja chica y políticas"
                />
                {c.activo !== false ? (
                  <DeleteRowButton
                    disabled={tieneAbierta}
                    title={tieneAbierta ? 'Cierre la sesión abierta antes de inactivar' : 'Inactivar caja chica'}
                    onClick={() => setConfirmEstado({ tipo: 'caja', item: c, activo: false })}
                  />
                ) : (
                  <ReactivateRowButton
                    title="Reactivar caja chica"
                    onClick={() => setConfirmEstado({ tipo: 'caja', item: c, activo: true })}
                  />
                )}
              </Can>
            </ActionCell>
          )
        },
        size: 110,
        enableColumnFilter: false,
        enableSorting: false
      }
    ],
    [sucursalesMap]
  )

  const categoriasColumns = useMemo(
    () => [
      {
        accessorKey: 'orden',
        header: 'Orden',
        size: 80,
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300">
            {row.original.orden ?? 0}
          </span>
        )
      },
      {
        accessorKey: 'nombre',
        header: 'Categoría',
        cell: ({ row }) => (
          <div>
            <div className="font-semibold text-slate-800 dark:text-white">{row.original.nombre}</div>
            {row.original.empresa_nombre && (
              <div className="text-xs text-slate-400 mt-0.5">{row.original.empresa_nombre}</div>
            )}
          </div>
        )
      },
      {
        accessorKey: 'descripcion',
        header: 'Descripción',
        cell: ({ row }) => (
          <span className="text-xs text-slate-600 dark:text-slate-300">{row.original.descripcion || '-'}</span>
        )
      },
      {
        accessorKey: 'requiere_sustento',
        header: 'Sustento',
        cell: ({ row }) => (
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${row.original.requiere_sustento
                ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400'
                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
          >
            {row.original.requiere_sustento ? 'Obligatorio' : 'Opcional'}
          </span>
        )
      },
      {
        accessorKey: 'activo',
        header: 'Estado',
        cell: ({ row }) => {
          const isActive = row.original.activo !== false
          return (
            <div className="flex justify-center">
              <span className={isActive ? 'badge-green' : 'badge-gray'}>{isActive ? 'Activa' : 'Inactiva'}</span>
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
          const cat = row.original
          return (
            <ActionCell>
              <Can I="administrar" a="caja_chica">
                <EditRowButton
                  onClick={() => {
                    setCatEdit(cat)
                    setIsCatModalOpen(true)
                  }}
                  title="Editar categoría"
                />
                {cat.activo !== false ? (
                  <DeleteRowButton
                    title="Inactivar categoría"
                    onClick={() => setConfirmEstado({ tipo: 'categoria', item: cat, activo: false })}
                  />
                ) : (
                  <ReactivateRowButton
                    title="Reactivar categoría"
                    onClick={() => setConfirmEstado({ tipo: 'categoria', item: cat, activo: true })}
                  />
                )}
              </Can>
            </ActionCell>
          )
        },
        size: 110,
        enableColumnFilter: false,
        enableSorting: false
      }
    ],
    []
  )

  const isInlineOpen = isCajaModalOpen || isCatModalOpen
  const hasExportableRows = tab === 'fondos' ? cajasFiltradas.length > 0 : categoriasFiltradas.length > 0

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="Cajas Chicas y Fondos Fijos"
        subtitle={`${cajas.length} ${cajas.length === 1 ? 'caja chica registrada' : 'cajas chicas registradas'} · ${categorias.length} ${categorias.length === 1 ? 'categoría de gasto' : 'categorías de gasto'}`}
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
            <RefreshButton onClick={handleRefresh} loading={isLoading} title="Actualizar cajas chicas y categorías" />
            <ExportExcelButton
              onClick={handleExport}
              disabled={isLoading || !hasExportableRows}
              label="Excel"
              title="Exportar listado actual a Excel"
            />
            <Can I="administrar" a="caja_chica">
              {tab === 'fondos' ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCajaModalOpen(false)
                      setIsCatModalOpen(false)
                      setTab('categorias')
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                    title="Ir a gestionar categorías de movimientos"
                  >
                    <TagIcon className="h-4 w-4 text-[#01a59c]" />
                    Categorías ({categorias.length})
                  </button>
                  <NewButton
                    label="Nueva Caja Chica"
                    title="Registrar nueva Caja Chica"
                    onClick={() => {
                      setIsCatModalOpen(false)
                      setCajaEdit(null)
                      setIsCajaModalOpen(true)
                    }}
                  />
                </>
              ) : (
                <NewButton
                  label="Nueva Categoría"
                  title="Registrar nueva Categoría de Gasto"
                  onClick={() => {
                    setIsCajaModalOpen(false)
                    setCatEdit(null)
                    setIsCatModalOpen(true)
                  }}
                />
              )}
            </Can>
          </>
        }
      />

      {/* Barra estándar de pestañas, estado, vista y buscador */}
      {!isInlineOpen && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3 w-full sm:w-auto flex-wrap">
            {/* Selector de Pestaña */}
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
              {[
                { id: 'fondos', label: `Fondos Fijos (${cajas.length})` },
                { id: 'categorias', label: `Categorías (${categorias.length})` }
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all cursor-pointer ${tab === t.id
                      ? 'bg-white dark:bg-slate-900 text-[#01a59c] dark:text-teal-400 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
                    }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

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

            {/* Selector de Vista (solo para Fondos Fijos) */}
            {tab === 'fondos' && (
              <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setViewMode('cards')}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${viewMode === 'cards'
                      ? 'bg-white dark:bg-slate-900 text-[#01a59c] dark:text-teal-400 shadow-xs'
                      : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  title="Vista de Fondos en Tarjetas"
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
            )}
          </div>

          {/* Buscador */}
          <div className="relative w-full sm:w-80">
            <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder={
                tab === 'fondos'
                  ? 'Buscar por código, caja, sucursal o responsable...'
                  : 'Buscar por categoría o descripción...'
              }
              value={busq}
              onChange={(e) => setBusq(e.target.value)}
              className="w-full pl-9 pr-4 py-1.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-[#01a59c] focus:bg-white dark:focus:bg-slate-900 outline-none text-xs dark:text-white transition-all"
            />
          </div>
        </div>
      )}

      {/* Contenido Principal: Formularios Inline o Listados */}
      {isCajaModalOpen ? (
        <CajaChicaManagerModal
          isOpen={isCajaModalOpen}
          onClose={() => {
            setIsCajaModalOpen(false)
            setCajaEdit(null)
          }}
          cajaEdit={cajaEdit}
          onSuccess={loadData}
          variant="inline"
        />
      ) : isCatModalOpen ? (
        <CategoriaCajaChicaModal
          isOpen={isCatModalOpen}
          onClose={() => {
            setIsCatModalOpen(false)
            setCatEdit(null)
          }}
          categoriaEdit={catEdit}
          onSuccess={loadData}
          variant="inline"
        />
      ) : tab === 'categorias' ? (
        <DataTable
          data={categoriasFiltradas}
          columns={categoriasColumns}
          pagination={true}
          loading={isLoading}
          emptyMessage={
            estadoFiltro === 'inactivos'
              ? 'No hay categorías inactivas registradas.'
              : 'No se encontraron categorías de gasto registradas.'
          }
        />
      ) : viewMode === 'table' ? (
        <DataTable
          data={cajasFiltradas}
          columns={fondosColumns}
          pagination={true}
          loading={isLoading}
          emptyMessage={
            estadoFiltro === 'inactivos'
              ? 'No hay cajas chicas inactivas registradas.'
              : 'No se encontraron cajas chicas registradas.'
          }
        />
      ) : isLoading ? (
        <div className="py-16 text-center text-slate-400 dark:text-slate-500">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-[#01a59c] mb-3" />
          <p className="text-sm">Cargando cajas chicas...</p>
        </div>
      ) : cajasFiltradas.length === 0 ? (
        <div className="p-12 text-center text-slate-400 dark:text-slate-500">
          <ArchiveBoxIcon className="h-12 w-12 mx-auto stroke-1 mb-3 text-slate-300 dark:text-slate-600" />
          <p className="text-base font-medium text-slate-600 dark:text-slate-300">
            {estadoFiltro === 'inactivos'
              ? 'No hay cajas chicas inactivas registradas'
              : 'No se encontraron cajas chicas registradas'}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Crea un fondo fijo de caja chica para configurar su responsable y políticas de gasto.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {cajasFiltradas.map((c) => {
            const isActive = c.activo !== false
            const tieneAbierta = Boolean(c.sesion_abierta)
            const symbol = c.moneda_id === 'USD' ? '$' : 'S/'
            const fondo = Number(c.monto_fondo_fijo || 0)
            const actual = Number(c.monto_actual || 0)
            const pctDisponible = fondo > 0 ? Math.min(100, Math.max(0, (actual / fondo) * 100)) : 0
            const pctAlerta = Number(c.porcentaje_alerta_reposicion ?? 20)
            const enAlerta = fondo > 0 && pctDisponible <= pctAlerta
            const sucNombre = c.sucursal_nombre || (c.branch_id ? sucursalesMap[c.branch_id] : '')

            return (
              <div
                key={c.id}
                className={`bg-white dark:bg-slate-900 rounded-2xl border shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between overflow-hidden ${isActive
                    ? 'border-slate-200/70 dark:border-slate-800/70'
                    : 'border-slate-200/60 dark:border-slate-800/50 opacity-85'
                  }`}
              >
                {/* Cabecera de la Tarjeta */}
                <div className="p-5 border-b border-slate-100 dark:border-slate-800/80">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-11 w-11 rounded-xl bg-teal-50 dark:bg-teal-950/40 text-[#01a59c] flex items-center justify-center font-bold text-sm tracking-wider border border-teal-100 dark:border-teal-800/40 shrink-0">
                        {c.identificador_caja || 'CC'}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-semibold text-slate-900 dark:text-white text-base truncate">{c.nombre}</h3>
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          <span className="text-[10px] font-semibold tracking-wide uppercase px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {c.moneda_id || 'PEN'}
                          </span>
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${isActive
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400'
                                : 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400'
                              }`}
                          >
                            {isActive ? 'Activa' : 'Inactiva'}
                          </span>
                          {tieneAbierta && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-teal-50 text-[#01a59c] dark:bg-teal-950/50 dark:text-teal-300">
                              Sesión abierta
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <ActionCell className="shrink-0">
                      <Can I="administrar" a="caja_chica">
                        <EditRowButton
                          onClick={() => {
                            setCajaEdit(c)
                            setIsCajaModalOpen(true)
                          }}
                          title="Editar caja chica y políticas"
                        />
                        {isActive ? (
                          <DeleteRowButton
                            disabled={tieneAbierta}
                            title={tieneAbierta ? 'Cierre la sesión abierta antes de inactivar' : 'Inactivar caja chica'}
                            onClick={() => setConfirmEstado({ tipo: 'caja', item: c, activo: false })}
                          />
                        ) : (
                          <ReactivateRowButton
                            title="Reactivar caja chica"
                            onClick={() => setConfirmEstado({ tipo: 'caja', item: c, activo: true })}
                          />
                        )}
                      </Can>
                    </ActionCell>
                  </div>

                  {sucNombre && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 truncate">
                      Sucursal: <span className="font-medium text-slate-700 dark:text-slate-300">{sucNombre}</span>
                    </p>
                  )}
                </div>

                {/* Cuerpo de Fondo y Políticas */}
                <div className="p-5 flex-1 space-y-4">
                  <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                    <div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Fondo Fijo</span>
                      <span className="font-mono text-sm font-bold text-slate-800 dark:text-slate-100">
                        {symbol} {fondo.toFixed(2)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Saldo Actual</span>
                      <span
                        className={`font-mono text-sm font-bold ${enAlerta ? 'text-amber-600 dark:text-amber-400' : 'text-[#01a59c]'
                          }`}
                      >
                        {symbol} {actual.toFixed(2)}
                      </span>
                    </div>
                    <div className="col-span-2 pt-1">
                      <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${enAlerta ? 'bg-amber-500' : 'bg-[#01a59c]'
                            }`}
                          style={{ width: `${pctDisponible}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1">
                        <span>{pctDisponible.toFixed(0)}% disponible</span>
                        <span>Alerta reposición ≤ {pctAlerta}%</span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-[11px]">
                      <ShieldCheckIcon className="h-4 w-4" />
                      Políticas de Control
                    </div>
                    <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                      <span>Tope máx. por gasto</span>
                      <span className="font-mono font-medium">
                        {Number(c.monto_maximo_gasto || 0) > 0
                          ? `${symbol} ${Number(c.monto_maximo_gasto).toFixed(2)}`
                          : 'Libre'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                      <span>Mín. sustento obligatorio</span>
                      <span className="font-mono font-medium">
                        {Number(c.monto_minimo_sustento || 0) > 0
                          ? `${symbol} ${Number(c.monto_minimo_sustento).toFixed(2)}`
                          : 'Opcional'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Pie de Tarjeta */}
                <div className="px-5 py-3 bg-slate-50/70 dark:bg-slate-800/30 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-400">
                  <div className="flex items-center gap-1.5 truncate max-w-[65%]">
                    <span className="text-slate-400">Responsable:</span>
                    <span
                      className={`font-medium truncate ${c.responsable_nombre ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500 italic'
                        }`}
                    >
                      {c.responsable_nombre || 'Sin asignar'}
                    </span>
                  </div>
                  <span>
                    ID: <code className="font-mono text-slate-500 dark:text-slate-400">{c.identificador_caja || '-'}</code>
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Modal estándar de confirmación */}
      <Modal
        isOpen={Boolean(confirmEstado)}
        onClose={() => {
          if (!isUpdating) setConfirmEstado(null)
        }}
        variant="modal"
        size="md"
        title={
          confirmEstado?.tipo === 'caja'
            ? confirmEstado.activo
              ? 'Confirmar Reactivación de Caja Chica'
              : 'Confirmar Inactivación de Caja Chica'
            : confirmEstado?.activo
              ? 'Confirmar Reactivación de Categoría'
              : 'Confirmar Inactivación de Categoría'
        }
        confirmText={isUpdating ? 'Procesando...' : confirmEstado?.activo ? 'Sí, reactivar' : 'Sí, inactivar'}
        cancelText="Cancelar"
        isProcessing={isUpdating}
        onConfirm={handleConfirmToggle}
      >
        {confirmEstado && (
          <div className="flex items-start gap-3 text-amber-600 dark:text-amber-400">
            <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-full shrink-0">
              <ExclamationTriangleIcon className="h-6 w-6" />
            </div>
            <div>
              <h4 className="font-semibold text-slate-900 dark:text-white">
                {confirmEstado.activo
                  ? `¿Reactivar "${confirmEstado.item?.nombre}"?`
                  : `¿Está seguro de inactivar "${confirmEstado.item?.nombre}"?`}
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                {confirmEstado.tipo === 'caja'
                  ? confirmEstado.activo
                    ? 'El fondo fijo volverá a estar disponible para aperturar sesiones operativas.'
                    : 'El fondo fijo dejará de estar disponible para nuevas operaciones hasta ser reactivado.'
                  : confirmEstado.activo
                    ? 'La categoría volverá a aparecer como opción al registrar egresos en Caja Chica.'
                    : 'La categoría dejará de mostrarse en nuevos egresos, conservando su historial contable.'}
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
