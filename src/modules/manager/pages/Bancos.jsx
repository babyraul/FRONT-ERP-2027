import { useEffect, useState, useCallback, useMemo } from 'react'
import {
  PencilIcon,
  NoSymbolIcon,
  CheckCircleIcon,
  BuildingLibraryIcon,
  ArrowLeftIcon,
  MagnifyingGlassIcon
} from '@heroicons/react/24/outline'
import { Link } from 'react-router-dom'
import { bancoController } from '../controllers/banco.js'
import { exportToExcel } from '../../../utils/exportExcel.js'
import { toast } from '../../../utils/toast'
import { formatearFechaHora } from '../../../utils/Operaciones.js'
import BancoModal from '../components/BancoModal.jsx'
import { DataTable } from '../../../components/ui/DataTable.jsx'
import PageHeader from '../../../components/ui/PageHeader.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import { KpiSummary } from '../../../components/ui/KpiSummary.jsx'
import {
  NewButton,
  ExportExcelButton,
  RefreshButton,
  ActionCell
} from '../../../components/ui/ActionButtons.jsx'
import Can from '../../../components/ui/Can.jsx'
import ModalConfirmacion from '../../../components/ui/ModalConfirmacion.jsx'
import { useRefresh } from '../../../hooks/useRefresh.js'

const ESTADO_OPTIONS = [
  { value: 'todos', label: 'Todos los estados' },
  { value: 'activos', label: 'Solo activos' },
  { value: 'inactivos', label: 'Solo suspendidos' }
]

const MONEDA_OPTIONS = [
  { value: 'todas', label: 'Todas las monedas' },
  { value: 'PEN', label: 'PEN (Soles)' },
  { value: 'USD', label: 'USD (Dólares)' }
]

export function Bancos() {
  const [bancos, setBancos] = useState([])
  const [loading, setLoading] = useState(true)
  const [busq, setBusq] = useState('')
  const [estadoFiltro, setEstadoFiltro] = useState('todos')
  const [monedaFiltro, setMonedaFiltro] = useState('todas')

  const [isModalOpen, setModalOpen] = useState(false)
  const [bancoEdit, setBancoEdit] = useState(null)

  const [confirmSuspendId, setConfirmSuspendId] = useState(null)
  const [confirmLoading, setConfirmLoading] = useState(false)

  const loadBancos = useCallback(async () => {
    setLoading(true)
    const res = await bancoController.getAll()
    if (res.success) setBancos(res.data || [])
    else toast.error(res.message || 'Error al cargar las cuentas bancarias')
    setLoading(false)
  }, [])

  useEffect(() => {
    loadBancos()
  }, [loadBancos])

  const { isLoading, handleRefresh } = useRefresh(loadBancos, loading)

  const handleOpenNew = () => {
    setBancoEdit(null)
    setModalOpen(true)
  }

  const handleOpenEdit = (item) => {
    setBancoEdit(item)
    setModalOpen(true)
  }

  const handleSaveModal = async (data) => {
    const res = bancoEdit
      ? await bancoController.update(bancoEdit.id, data)
      : await bancoController.create(data)

    if (res.success) {
      setModalOpen(false)
      setBancoEdit(null)
      toast.success(
        bancoEdit
          ? 'Cuenta bancaria actualizada correctamente'
          : 'Cuenta bancaria registrada correctamente'
      )
      loadBancos()
    } else {
      toast.error(res.message || 'Error al guardar la cuenta bancaria')
    }
  }

  const handleConfirmSuspend = async () => {
    const id = confirmSuspendId
    setConfirmLoading(true)
    const res = await bancoController.delete(id)
    setConfirmLoading(false)
    setConfirmSuspendId(null)

    if (res.success) {
      toast.success('Cuenta bancaria suspendida correctamente')
      loadBancos()
    } else {
      toast.error(res.message || 'Error al suspender la cuenta bancaria')
    }
  }

  const handleReactivate = useCallback(async (item) => {
    const res = await bancoController.update(item.id, { activo: true })
    if (res.success) {
      toast.success('Cuenta bancaria reactivada correctamente')
      loadBancos()
    } else {
      toast.error(res.message || 'Error al reactivar la cuenta bancaria')
    }
  }, [loadBancos])

  const kpiItems = useMemo(() => {
    const total = bancos.length
    const activas = bancos.filter((b) => b.activo !== false).length
    const pen = bancos.filter((b) => b.tipo_moneda === 'PEN' && b.activo !== false).length
    const usd = bancos.filter((b) => b.tipo_moneda === 'USD' && b.activo !== false).length
    const detraccion = bancos.filter((b) => b.es_detraccion && b.activo !== false).length

    return [
      { label: 'Total Cuentas', value: total, tone: 'default' },
      { label: 'Cuentas Activas', value: activas, tone: 'teal' },
      { label: 'Activas PEN / USD', value: `${pen} / ${usd}`, tone: 'muted' },
      { label: 'Detracción (SPOT)', value: detraccion, tone: 'default' }
    ]
  }, [bancos])

  const filtered = useMemo(() => {
    let items = bancos

    if (estadoFiltro === 'activos') {
      items = items.filter((b) => b.activo !== false)
    } else if (estadoFiltro === 'inactivos') {
      items = items.filter((b) => b.activo === false)
    }

    if (monedaFiltro !== 'todas') {
      items = items.filter((b) => b.tipo_moneda === monedaFiltro)
    }

    if (busq.trim()) {
      const q = busq.toLowerCase().trim()
      items = items.filter(
        (b) =>
          b.banco?.toLowerCase().includes(q) ||
          b.titular?.toLowerCase().includes(q) ||
          b.numero_cuenta?.toLowerCase().includes(q) ||
          b.cci?.toLowerCase().includes(q) ||
          b.sucursal_nombre?.toLowerCase().includes(q)
      )
    }

    return items
  }, [bancos, estadoFiltro, monedaFiltro, busq])

  const handleExport = () => {
    const data = filtered.map((b) => ({
      Banco: b.banco,
      Titular: b.titular || '-',
      'N° Cuenta': b.numero_cuenta,
      CCI: b.cci || '-',
      Moneda: b.tipo_moneda,
      Detracción: b.es_detraccion ? 'Sí' : 'No',
      Estado: b.activo !== false ? 'Activo' : 'Suspendido',
      Actualizado: formatearFechaHora(b.updated_at || b.created_at)
    }))
    exportToExcel(data, 'bancos', 'Bancos')
    toast.success('Archivo descargado', 'El listado de bancos se ha exportado correctamente a Excel.')
  }

  const columns = useMemo(
    () => [
      {
        accessorKey: 'banco',
        header: 'Banco',
        cell: (info) => (
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-md bg-teal-50 dark:bg-teal-950/40 text-[#01a59c] shrink-0">
              <BuildingLibraryIcon className="h-4 w-4" />
            </div>
            <div>
              <span className="font-semibold text-slate-800 dark:text-slate-100 block">
                {info.getValue()}
              </span>
              {info.row.original.sucursal_nombre && (
                <span className="text-[11px] text-slate-400">
                  {info.row.original.sucursal_nombre}
                </span>
              )}
            </div>
          </div>
        ),
        size: 220
      },
      {
        accessorKey: 'titular',
        header: 'Titular',
        cell: (info) => (
          <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
            {info.getValue() || <span className="text-slate-400 italic">No registrado</span>}
          </span>
        ),
        size: 200
      },
      {
        accessorKey: 'numero_cuenta',
        header: 'N° Cuenta',
        cell: (info) => (
          <span className=" text-xs font-semibold text-slate-700 dark:text-slate-200">
            {info.getValue()}
          </span>
        ),
        size: 180
      },
      {
        accessorKey: 'cci',
        header: 'CCI',
        cell: (info) => (
          <span className=" text-xs text-slate-600 dark:text-slate-300">
            {info.getValue() || <span className="text-slate-400 italic">No registrado</span>}
          </span>
        ),
        size: 180
      },
      {
        accessorKey: 'tipo_moneda',
        header: 'Moneda',
        cell: (info) => (
          <div className="flex justify-center">
            <span className={info.getValue() === 'USD' ? 'badge-blue' : 'badge-teal'}>
              {info.getValue()}
            </span>
          </div>
        ),
        size: 95
      },
      {
        accessorKey: 'es_detraccion',
        header: 'Detracción',
        cell: (info) => (
          <div className="flex justify-center">
            {info.getValue() ? (
              <span className="badge-amber">SPOT</span>
            ) : (
              <span className="text-xs text-slate-400">—</span>
            )}
          </div>
        ),
        size: 100
      },
      {
        accessorKey: 'activo',
        header: 'Estado',
        cell: (info) => {
          const active = info.getValue() !== false
          return (
            <div className="flex justify-center">
              <span className={active ? 'badge-green' : 'badge-gray'}>
                {active ? 'Activo' : 'Suspendido'}
              </span>
            </div>
          )
        },
        size: 110,
        enableColumnFilter: false
      },
      {
        accessorKey: 'updated_at',
        header: 'Actualizado',
        cell: (info) => (
          <span className="text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
            {formatearFechaHora(info.getValue() || info.row.original.created_at)}
          </span>
        ),
        size: 160
      },
      {
        id: 'acciones',
        header: 'Acciones',
        cell: ({ row }) => {
          const isActive = row.original.activo !== false
          return (
            <ActionCell>
              <Can
                I="editar"
                a="bancos"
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
                <button
                  onClick={() => handleOpenEdit(row.original)}
                  className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/40 transition-colors cursor-pointer"
                  title="Editar Cuenta Bancaria"
                >
                  <PencilIcon className="h-4 w-4" />
                </button>
              </Can>

              {isActive ? (
                <Can
                  I="eliminar"
                  a="bancos"
                  fallback={
                    <button
                      disabled
                      className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed"
                      title="Sin permiso"
                    >
                      <NoSymbolIcon className="h-4 w-4" />
                    </button>
                  }
                >
                  <button
                    onClick={() => setConfirmSuspendId(row.original.id)}
                    className="p-1.5 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors cursor-pointer"
                    title="Suspender Cuenta Bancaria"
                  >
                    <NoSymbolIcon className="h-4 w-4" />
                  </button>
                </Can>
              ) : (
                <Can I="editar" a="bancos">
                  <button
                    onClick={() => handleReactivate(row.original)}
                    className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors cursor-pointer"
                    title="Reactivar Cuenta Bancaria"
                  >
                    <CheckCircleIcon className="h-4 w-4" />
                  </button>
                </Can>
              )}
            </ActionCell>
          )
        },
        size: 100,
        enableColumnFilter: false
      }
    ],
    [handleReactivate]
  )

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="Bancos y Cuentas Bancarias"
        subtitle={`${bancos.length} ${bancos.length === 1 ? 'cuenta registrada' : 'cuentas registradas'} en la sucursal`}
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
              title="Actualizar listado de bancos"
            />

            <ExportExcelButton
              onClick={handleExport}
              disabled={isLoading || filtered.length === 0}
              label="Excel"
              title="Exportar listado de bancos a Excel"
            />

            <Can I="crear" a="bancos">
              <NewButton
                onClick={handleOpenNew}
                label="Nueva Cuenta"
                title="Registrar nueva cuenta bancaria"
              />
            </Can>
          </>
        }
      />

      <KpiSummary items={kpiItems} />

      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
          <div className="w-full sm:w-48">
            <SearchableSelect
              options={ESTADO_OPTIONS}
              value={estadoFiltro}
              onChange={(val) => setEstadoFiltro(val || 'todos')}
              allowEmpty={false}
              placeholder="Estado..."
            />
          </div>

          <div className="w-full sm:w-48">
            <SearchableSelect
              options={MONEDA_OPTIONS}
              value={monedaFiltro}
              onChange={(val) => setMonedaFiltro(val || 'todas')}
              allowEmpty={false}
              placeholder="Moneda..."
            />
          </div>
        </div>

        <div className="relative w-full md:w-80">
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por banco, titular, cuenta o CCI..."
            value={busq}
            onChange={(e) => setBusq(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-[#01a59c] focus:bg-white dark:focus:bg-slate-900 outline-none text-xs dark:text-white transition-all"
          />
        </div>
      </div>

      {isModalOpen ? (
        <BancoModal
          isOpen={isModalOpen}
          onClose={() => {
            setModalOpen(false)
            setBancoEdit(null)
          }}
          onSave={handleSaveModal}
          banco={bancoEdit}
          variant="inline"
        />
      ) : (
        <DataTable
          data={filtered}
          columns={columns}
          pagination={true}
          loading={isLoading}
          emptyMessage={
            estadoFiltro === 'inactivos'
              ? 'No hay cuentas bancarias suspendidas.'
              : 'No se encontraron cuentas bancarias registradas.'
          }
        />
      )}

      <ModalConfirmacion
        isOpen={!!confirmSuspendId}
        onClose={() => !confirmLoading && setConfirmSuspendId(null)}
        onConfirm={handleConfirmSuspend}
        title="Confirmar Suspensión de Cuenta Bancaria"
        message="La cuenta bancaria pasará a estado suspendido y dejará de mostrarse en los selectores de pago, conservando su historial. Podrá reactivarse cuando lo requiera."
        confirmText="Sí, suspender"
        variant="warning"
        isLoading={confirmLoading}
      />
    </div>
  )
}
