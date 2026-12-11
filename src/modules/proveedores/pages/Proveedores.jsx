import { useEffect, useState, useCallback, useMemo } from 'react'
import {
  TruckIcon,
  PhoneIcon,
  EnvelopeIcon,
  CheckCircleIcon,
  XCircleIcon,
  ExclamationTriangleIcon
} from '@heroicons/react/24/outline'
import { DataTable } from '../../../components/ui/DataTable.jsx'
import Modal from '../../../components/ui/Modal.jsx'
import ProveedorModal from '../components/ProveedorModal.jsx'
import { proveedorController } from '../controllers/proveedor.js'
import { exportToExcel } from '../../../utils/exportExcel.js'
import { toast } from '../../../utils/toast.js'
import { useRefresh } from '../../../hooks/useRefresh.js'
import Can from '../../../components/ui/Can.jsx'
import PageHeader from '../../../components/ui/PageHeader.jsx'
import {
  ActionCell,
  EditRowButton,
  DeleteRowButton,
  ReactivateRowButton,
  RefreshButton,
  ExportExcelButton,
  NewButton
} from '../../../components/ui/ActionButtons.jsx'

export default function Proveedores() {
  const [proveedores, setProveedores] = useState([])
  const [loading, setLoading] = useState(true)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [selectedProveedor, setSelectedProveedor] = useState(null)
  const [proveedorAInactivar, setProveedorAInactivar] = useState(null)
  const [inactivarModalOpen, setInactivarModalOpen] = useState(false)
  const [isInactivating, setIsInactivating] = useState(false)
  const [proveedorAReactivar, setProveedorAReactivar] = useState(null)
  const [reactivarModalOpen, setReactivarModalOpen] = useState(false)
  const [isReactivating, setIsReactivating] = useState(false)

  const loadProveedores = useCallback(async () => {
    setLoading(true)
    const res = await proveedorController.getAll()
    if (res.success) {
      setProveedores(res.data)
    } else {
      toast.error(res.message || 'Error al cargar la lista de proveedores')
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    loadProveedores()
  }, [loadProveedores])

  const { isLoading, handleRefresh } = useRefresh(loadProveedores, loading)

  const handleExport = () => {
    if (proveedores.length === 0) {
      toast.error('No hay datos para exportar')
      return
    }

    const data = proveedores.map((p) => ({
      RUC: p.ruc,
      'Razón Social': p.razon_social,
      'Nombre Comercial': p.nombre_comercial || '',
      Dirección: p.direccion || '',
      Ubigeo: p.ubigeo_descripcion || p.ubigeo || '',
      Teléfono: p.telefono || '',
      Email: p.email || '',
      Contacto: p.persona_contacto || '',
      Mercadería: p.es_mercaderia ? 'SÍ' : 'NO',
      Servicio: p.es_servicio ? 'SÍ' : 'NO',
      ActivoFijo: p.es_activo ? 'SÍ' : 'NO',
      Comisiones: p.es_comisiones ? 'SÍ' : 'NO',
      Estado: p.activo ? 'Activo' : 'Inactivo',
    }))

    exportToExcel(data, 'proveedores', 'Proveedores')
  }

  const handleOpenNew = () => {
    setSelectedProveedor(null)
    setIsModalOpen(true)
  }

  const handleOpenEdit = (proveedor) => {
    setSelectedProveedor(proveedor)
    setIsModalOpen(true)
  }

  const handleSolicitarInactivar = (proveedor) => {
    setProveedorAInactivar(proveedor)
    setInactivarModalOpen(true)
  }

  const handleConfirmarInactivar = async () => {
    if (!proveedorAInactivar) return
    setIsInactivating(true)
    const res = await proveedorController.delete(proveedorAInactivar.id)
    setIsInactivating(false)

    if (res.success) {
      toast.success(res.message || 'Proveedor suspendido correctamente')
      setInactivarModalOpen(false)
      setProveedorAInactivar(null)
      loadProveedores()
    } else {
      toast.error(res.message || 'Error al suspender el proveedor')
    }
  }

  const handleSolicitarReactivar = (proveedor) => {
    setProveedorAReactivar(proveedor)
    setReactivarModalOpen(true)
  }

  const handleConfirmarReactivar = async () => {
    if (!proveedorAReactivar) return
    setIsReactivating(true)
    const res = await proveedorController.update(proveedorAReactivar.id, { activo: true })
    setIsReactivating(false)

    if (res.success) {
      toast.success('Proveedor reactivado correctamente')
      setReactivarModalOpen(false)
      setProveedorAReactivar(null)
      loadProveedores()
    } else {
      toast.error(res.message || 'Error al reactivar el proveedor')
    }
  }

  const handleSaveModal = async (formData) => {
    setIsProcessing(true)
    let res
    if (selectedProveedor) {
      res = await proveedorController.update(selectedProveedor.id, formData)
    } else {
      res = await proveedorController.create(formData)
    }

    if (res.success) {
      setIsModalOpen(false)
      toast.success(res.message || (selectedProveedor ? 'Proveedor actualizado' : 'Proveedor registrado'))
      loadProveedores()
    } else {
      toast.error(res.message || 'Error al procesar la solicitud')
    }
    setIsProcessing(false)
  }

  const columns = useMemo(() => [
    {
      id: 'acciones',
      header: 'Acciones',
      cell: ({ row }) => {
        const prov = row.original
        const isActivo = prov.activo !== false
        return (
          <ActionCell>
            <Can I="editar" a="proveedores">
              <EditRowButton
                onClick={() => handleOpenEdit(prov)}
                title="Editar Proveedor"
              />
            </Can>
            {isActivo ? (
              <Can I="eliminar" a="proveedores">
                <DeleteRowButton
                  onClick={() => handleSolicitarInactivar(prov)}
                  title="Suspender proveedor"
                />
              </Can>
            ) : (
              <Can I="editar" a="proveedores">
                <ReactivateRowButton
                  onClick={() => handleSolicitarReactivar(prov)}
                  title="Reactivar / Dar de alta proveedor"
                />
              </Can>
            )}
          </ActionCell>
        )
      },
      enableColumnFilter: false,
      enableSorting: false
    },
    {
      accessorKey: 'ruc',
      header: 'RUC',
      cell: info => (
        <span className="text-sm font-semibold tracking-wider text-slate-800 dark:text-slate-200">
          {info.getValue()}
        </span>
      ),
      size: 130
    },
    {
      accessorKey: 'razon_social',
      header: 'Razón Social / Nombre',
      cell: info => {
        return (
          <div className="flex flex-col">
            <span className="font-semibold text-slate-800 dark:text-slate-100 leading-snug">
              {info.getValue()}
            </span>
          </div>
        )
      },
      size: 260
    },
    {
      accessorKey: 'direccion',
      header: 'Dirección / Ubicación',
      cell: info => {
        const row = info.row.original
        return (
          <div className="flex flex-col text-xs max-w-xs truncate">
            <span className="text-slate-700 dark:text-slate-300 truncate" title={info.getValue() || ''}>
              {info.getValue() || <span className="text-slate-400 italic">Sin dirección</span>}
            </span>
            {row.ubigeo_descripcion && (
              <span className="text-[11px] text-slate-500 dark:text-slate-500 truncate" title={row.ubigeo_descripcion}>
                {row.ubigeo_descripcion}
              </span>
            )}
          </div>
        )
      },
      size: 240
    },
    {
      id: 'contacto',
      header: 'Contacto',
      cell: ({ row }) => {
        const { telefono, email, persona_contacto } = row.original
        return (
          <div className="flex flex-col gap-0.5 text-xs">
            {persona_contacto && (
              <span className="font-medium text-slate-800 dark:text-slate-200">
                {persona_contacto}
              </span>
            )}
            {telefono && (
              <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
                <PhoneIcon className="h-3 w-3 shrink-0" /> {telefono}
              </span>
            )}
            {email && (
              <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400 truncate max-w-[180px]" title={email}>
                <EnvelopeIcon className="h-3 w-3 shrink-0" /> {email}
              </span>
            )}
            {!telefono && !email && !persona_contacto && (
              <span className="text-slate-400 italic">No registrado</span>
            )}
          </div>
        )
      },
      size: 190
    },
    {
      id: 'clasificacion',
      header: 'Clasificación',
      cell: ({ row }) => {
        const p = row.original
        const tags = []
        if (p.es_mercaderia) tags.push({ label: 'Mercadería', color: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800' })
        if (p.es_servicio) tags.push({ label: 'Servicio', color: 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800' })
        if (p.es_activo) tags.push({ label: 'Activo Fijo', color: 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800' })
        if (p.es_comisiones) tags.push({ label: 'Comisiones', color: 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-400 border-purple-200 dark:border-purple-800' })

        return (
          <div className="flex flex-wrap gap-1">
            {tags.length > 0 ? (
              tags.map((t, idx) => (
                <span
                  key={idx}
                  className={`text-[10px] font-medium px-1.5 py-0.5 rounded border ${t.color}`}
                >
                  {t.label}
                </span>
              ))
            ) : (
              <span className="text-xs text-slate-400 italic">General</span>
            )}
          </div>
        )
      },
      size: 170,
      enableColumnFilter: false
    },
    {
      accessorKey: 'activo',
      header: 'Estado',
      cell: info => {
        const val = info.getValue()
        return (
          <div className="flex justify-center">
            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${val
              ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
              }`}>
              {val ? <CheckCircleIcon className="h-3.5 w-3.5" /> : <XCircleIcon className="h-3.5 w-3.5" />}
              {val ? 'Activo' : 'Inactivo'}
            </span>
          </div>
        )
      },
      size: 110,
      enableColumnFilter: false
    }
  ], [])

  return (
    <div className="space-y-6 p-6">
      {/* ── ENCABEZADO MODULAR GLOBAL (PageHeader) ── */}
      <PageHeader
        title="Proveedores"
        actions={
          <>
            <RefreshButton
              onClick={handleRefresh}
              loading={isLoading}
              title="Actualizar listado de proveedores"
            />
            <Can I="ver" a="proveedores">
              <ExportExcelButton
                onClick={handleExport}
                disabled={isLoading || proveedores.length === 0}
                label="Excel"
                title="Exportar listado a Excel"
              />
            </Can>
            <Can I="crear" a="proveedores">
              <NewButton
                onClick={handleOpenNew}
                label="Nuevo Proveedor"
                title="Registrar nuevo proveedor"
              />
            </Can>
          </>
        }
      />

      {/* ── CONTENIDO PRINCIPAL: TABLA DIRECTA O PANEL INLINE ── */}
      {isModalOpen ? (
        <ProveedorModal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false)
            setSelectedProveedor(null)
          }}
          onSave={handleSaveModal}
          proveedor={selectedProveedor}
          isProcessing={isProcessing}
          variant="inline"
        />
      ) : (
        <DataTable data={proveedores} columns={columns} pagination={true} loading={isLoading} />
      )}

      {/* ── MODAL MODERNO DE CONFIRMACIÓN DE SUSPENSIÓN ── */}
      <Modal
        isOpen={inactivarModalOpen}
        onClose={() => {
          if (!isInactivating) {
            setInactivarModalOpen(false)
            setProveedorAInactivar(null)
          }
        }}
        variant="modal"
        title="Confirmar Suspensión de Proveedor"
        size="md"
        confirmText={isInactivating ? 'Suspendiendo...' : 'Sí, suspender'}
        cancelText="Cancelar"
        isProcessing={isInactivating}
        onConfirm={handleConfirmarInactivar}
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 text-amber-600 dark:text-amber-400">
            <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-full shrink-0">
              <ExclamationTriangleIcon className="h-6 w-6" />
            </div>
            <div>
              <h4 className="font-semibold text-slate-900 dark:text-white">
                ¿Está seguro de suspender a este proveedor?
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                El proveedor <strong>&quot;{proveedorAInactivar?.razon_social || proveedorAInactivar?.nombre_comercial}&quot;</strong> (RUC: {proveedorAInactivar?.ruc}) pasará al estado <strong>Inactivo</strong> (suspendido) y no estará disponible para nuevas transacciones comerciales. Podrás reactivarlo en cualquier momento.
              </p>
            </div>
          </div>
        </div>
      </Modal>

      {/* ── MODAL MODERNO DE CONFIRMACIÓN DE REACTIVACIÓN / ALTA ── */}
      <Modal
        isOpen={reactivarModalOpen}
        onClose={() => {
          if (!isReactivating) {
            setReactivarModalOpen(false)
            setProveedorAReactivar(null)
          }
        }}
        variant="modal"
        title="Confirmar Alta de Proveedor"
        size="md"
        confirmText={isReactivating ? 'Reactivando...' : 'Sí, dar de alta'}
        cancelText="Cancelar"
        isProcessing={isReactivating}
        onConfirm={handleConfirmarReactivar}
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 text-emerald-600 dark:text-emerald-400">
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-full shrink-0">
              <CheckCircleIcon className="h-6 w-6" />
            </div>
            <div>
              <h4 className="font-semibold text-slate-900 dark:text-white">
                ¿Está seguro de dar de alta a este proveedor?
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                El proveedor <strong>&quot;{proveedorAReactivar?.razon_social || proveedorAReactivar?.nombre_comercial}&quot;</strong> (RUC: {proveedorAReactivar?.ruc}) volverá al estado <strong>Activo</strong> y estará disponible nuevamente para transacciones comerciales.
              </p>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  )
}
