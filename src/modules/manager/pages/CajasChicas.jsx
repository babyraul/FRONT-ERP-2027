import { useEffect, useState, useCallback, useMemo } from 'react'
import { Link } from 'react-router-dom'
import PageHeader from '../../../components/ui/PageHeader.jsx'
import { DataTable } from '../../../components/ui/DataTable.jsx'
import Modal from '../../../components/ui/Modal.jsx'
import KpiSummary from '../../../components/ui/KpiSummary.jsx'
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
import CajaChicaManagerModal from '../components/CajaChicaManagerModal.jsx'
import CategoriaGastoModal from '../components/CategoriaGastoModal.jsx'
import { useRefresh } from '../../../hooks/useRefresh.js'
import { exportToExcel } from '../../../utils/exportExcel.js'
import { toast } from '../../../utils/toast.js'

export function CajasChicas() {
  const [tab, setTab] = useState('fondos')
  const [cajas, setCajas] = useState([])
  const [categorias, setCategorias] = useState([])
  const [loading, setLoading] = useState(true)

  const [isCajaModalOpen, setIsCajaModalOpen] = useState(false)
  const [cajaEdit, setCajaEdit] = useState(null)

  const [isCatModalOpen, setIsCatModalOpen] = useState(false)
  const [catEdit, setCatEdit] = useState(null)

  const [confirmEstado, setConfirmEstado] = useState(null)
  const [isUpdating, setIsUpdating] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    const [resCajas, resCats] = await Promise.all([
      cajaChicaController.listarCajas({ solo_activas: false }),
      cajaChicaController.listarCategorias({ solo_activas: false })
    ])
    if (resCajas.success) setCajas(resCajas.data || [])
    else toast.error('Error al cargar cajas chicas', resCajas.message)

    if (resCats.success) setCategorias(resCats.data || [])
    setLoading(false)
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const { isLoading, handleRefresh } = useRefresh(loadData, loading)

  const kpis = useMemo(() => {
    const activas = cajas.filter((c) => c.activo !== false)
    return {
      totalFondos: cajas.length,
      activas: activas.length,
      montoFijoTotal: activas.reduce((a, c) => a + Number(c.monto_fondo_fijo || 0), 0),
      categoriasActivas: categorias.filter((c) => c.activo !== false).length
    }
  }, [cajas, categorias])

  const handleConfirmToggle = async () => {
    if (!confirmEstado) return
    setIsUpdating(true)
    const { tipo, item, activo } = confirmEstado
    const res =
      tipo === 'caja'
        ? await cajaChicaController.ajustarFondoFijo(item.id, {
            activo,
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
    const rows = cajas.map((c) => ({
      Identificador: c.identificador_caja || '-',
      Nombre: c.nombre,
      Responsable: c.responsable_nombre || '-',
      Moneda: c.moneda_id || 'PEN',
      'Fondo Fijo': Number(c.monto_fondo_fijo || 0).toFixed(2),
      'Saldo Actual': Number(c.monto_actual || 0).toFixed(2),
      'Tope Gasto': Number(c.monto_maximo_gasto || 0).toFixed(2),
      'Mín. Sustento': Number(c.monto_minimo_sustento || 0).toFixed(2),
      '% Alerta': c.porcentaje_alerta_reposicion ?? 20,
      Estado: c.activo !== false ? 'ACTIVA' : 'INACTIVA'
    }))
    exportToExcel(rows, 'cajas_chicas_manager', 'CajasChicas')
  }

  const fondosColumns = useMemo(
    () => [
      {
        id: 'acciones',
        header: 'Acciones',
        cell: ({ row }) => {
          const c = row.original
          const tieneAbierta = Boolean(c.sesion_abierta)
          return (
            <ActionCell>
              <EditRowButton
                onClick={() => {
                  setCajaEdit(c)
                  setIsCajaModalOpen(true)
                }}
                title="Editar configuración y políticas"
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
            </ActionCell>
          )
        },
        enableColumnFilter: false,
        enableSorting: false
      },
      {
        accessorKey: 'identificador_caja',
        header: 'Código',
        cell: ({ row }) => (
          <span className="font-mono font-bold text-xs text-[#01a59c]">{row.original.identificador_caja || '-'}</span>
        )
      },
      { accessorKey: 'nombre', header: 'Nombre' },
      { accessorKey: 'responsable_nombre', header: 'Responsable' },
      { accessorKey: 'moneda_id', header: 'Moneda' },
      {
        accessorKey: 'monto_fondo_fijo',
        header: 'Fondo Fijo',
        cell: ({ row }) => (
          <div className="text-right font-mono text-xs font-bold">
            {row.original.moneda_id === 'USD' ? '$' : 'S/'} {Number(row.original.monto_fondo_fijo || 0).toFixed(2)}
          </div>
        )
      },
      {
        accessorKey: 'monto_actual',
        header: 'Saldo Actual',
        cell: ({ row }) => (
          <div className="text-right font-mono text-xs font-black text-[#01a59c]">
            {row.original.moneda_id === 'USD' ? '$' : 'S/'} {Number(row.original.monto_actual || 0).toFixed(2)}
          </div>
        )
      },
      {
        id: 'politicas',
        header: 'Políticas',
        cell: ({ row }) => (
          <div className="text-[11px] text-slate-600 dark:text-slate-300 font-mono">
            Máx: {Number(row.original.monto_maximo_gasto || 0) > 0 ? row.original.monto_maximo_gasto : 'Libre'} · Alerta:{' '}
            {row.original.porcentaje_alerta_reposicion ?? 20}%
          </div>
        )
      },
      {
        accessorKey: 'activo',
        header: 'Estado',
        cell: ({ row }) => (
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
              row.original.activo !== false ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
            }`}
          >
            {row.original.activo !== false ? 'ACTIVA' : 'INACTIVA'}
          </span>
        )
      }
    ],
    []
  )

  const categoriasColumns = useMemo(
    () => [
      {
        id: 'acciones',
        header: 'Acciones',
        cell: ({ row }) => {
          const cat = row.original
          return (
            <ActionCell>
              <EditRowButton
                onClick={() => {
                  setCatEdit(cat)
                  setIsCatModalOpen(true)
                }}
              />
              {cat.activo !== false ? (
                <DeleteRowButton onClick={() => setConfirmEstado({ tipo: 'categoria', item: cat, activo: false })} />
              ) : (
                <ReactivateRowButton onClick={() => setConfirmEstado({ tipo: 'categoria', item: cat, activo: true })} />
              )}
            </ActionCell>
          )
        },
        enableColumnFilter: false,
        enableSorting: false
      },
      { accessorKey: 'orden', header: 'Orden' },
      { accessorKey: 'nombre', header: 'Nombre' },
      { accessorKey: 'descripcion', header: 'Descripción' },
      {
        accessorKey: 'requiere_sustento',
        header: 'Exige Sustento',
        cell: ({ row }) => (
          <span className="text-xs font-bold">{row.original.requiere_sustento ? 'Sí' : 'Opcional'}</span>
        )
      },
      {
        accessorKey: 'activo',
        header: 'Estado',
        cell: ({ row }) => (
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
              row.original.activo !== false ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
            }`}
          >
            {row.original.activo !== false ? 'ACTIVA' : 'INACTIVA'}
          </span>
        )
      }
    ],
    []
  )

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="Gestión de Cajas Chicas (Manager)"
        subtitle="Alta administrativa, identificación única, responsables, topes y categorías operativas (R204)"
        actions={
          <>
            <Link
              to="/caja-chica"
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
            >
              Ir a Operación Diaria
            </Link>
            {tab === 'fondos' ? (
              <NewButton
                label="Nueva Caja Chica"
                onClick={() => {
                  setCajaEdit(null)
                  setIsCajaModalOpen(true)
                }}
              />
            ) : (
              <NewButton
                label="Nueva Categoría"
                onClick={() => {
                  setCatEdit(null)
                  setIsCatModalOpen(true)
                }}
              />
            )}
            <RefreshButton onClick={handleRefresh} loading={isLoading} />
            <ExportExcelButton onClick={handleExport} disabled={isLoading} />
          </>
        }
      />

      <KpiSummary
        items={[
          { label: 'Fondos Registrados', value: kpis.totalFondos, tone: 'default' },
          { label: 'Fondos Activos', value: kpis.activas, tone: 'teal' },
          { label: 'Capital Asignado', value: kpis.montoFijoTotal, currency: true, tone: 'default' },
          { label: 'Categorías Activas', value: kpis.categoriasActivas, tone: 'muted' }
        ]}
      />

      <div className="flex flex-wrap gap-2 text-sm">
        {[
          { id: 'fondos', label: `Fondos Fijos (${cajas.length})` },
          { id: 'categorias', label: `Categorías de Gasto (${categorias.length})` }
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

      {tab === 'fondos' ? (
        <DataTable data={cajas} columns={fondosColumns} pagination={true} loading={isLoading} />
      ) : (
        <DataTable data={categorias} columns={categoriasColumns} pagination={true} loading={isLoading} />
      )}

      <CajaChicaManagerModal
        isOpen={isCajaModalOpen}
        onClose={() => setIsCajaModalOpen(false)}
        cajaEdit={cajaEdit}
        onSuccess={loadData}
      />

      <CategoriaGastoModal
        isOpen={isCatModalOpen}
        onClose={() => setIsCatModalOpen(false)}
        categoriaEdit={catEdit}
        onSuccess={loadData}
      />

      <Modal
        isOpen={Boolean(confirmEstado)}
        onClose={() => setConfirmEstado(null)}
        variant="modal"
        size="sm"
        title={confirmEstado?.activo ? 'Confirmar Reactivación' : 'Confirmar Inactivación'}
        confirmText={confirmEstado?.activo ? 'Reactivar' : 'Inactivar'}
        onConfirm={handleConfirmToggle}
        isProcessing={isUpdating}
      >
        <p className="text-xs text-slate-600 dark:text-slate-300">
          ¿Confirma {confirmEstado?.activo ? 'reactivar' : 'inactivar'} <strong>{confirmEstado?.item?.nombre}</strong>?
        </p>
      </Modal>
    </div>
  )
}
