import { useEffect, useState, useCallback, useMemo } from 'react'
import {
  PhoneIcon,
  EnvelopeIcon,
  IdentificationIcon,
  CurrencyDollarIcon,
  ExclamationTriangleIcon
} from '@heroicons/react/24/outline'
import { DataTable } from '../../../components/ui/DataTable.jsx'
import Modal from '../../../components/ui/Modal.jsx'
import ClienteModal from '../components/ClienteModal.jsx'
import { clienteController } from '../controllers/cliente.js'
import { tablasFijasService } from '../../../utils/tablasFijas.js'
import { exportToExcel } from '../../../utils/exportExcel.js'
import { toast } from '../../../utils/toast.js'
import Can from '../../../components/ui/Can.jsx'
import PageHeader from '../../../components/ui/PageHeader.jsx'
import {
  ActionCell,
  EditRowButton,
  DeleteRowButton,
  RefreshButton,
  ExportExcelButton,
  NewButton
} from '../../../components/ui/ActionButtons.jsx'

export default function Clientes() {
  const [clientes, setClientes] = useState([])
  const [tiposDocumento, setTiposDocumento] = useState([])
  const [loading, setLoading] = useState(true)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [selectedCliente, setSelectedCliente] = useState(null)
  const [clienteAEliminar, setClienteAEliminar] = useState(null)
  const [eliminarModalOpen, setEliminarModalOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  // Cargar tipos de documento para los filtros y modal
  useEffect(() => {
    async function loadCatalogos() {
      const res = await tablasFijasService.getTiposDocumento()
      if (res.success && res.data) {
        setTiposDocumento(res.data)
      }
    }
    loadCatalogos()
  }, [])

  // Cargar clientes desde el backend
  const loadClientes = useCallback(async () => {
    setLoading(true)
    const res = await clienteController.getAll()
    if (res.success) {
      setClientes(res.data)
    } else {
      toast.error(res.message || 'Error al cargar los clientes')
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    loadClientes()
  }, [loadClientes])

  // Exportar a Excel
  const handleExport = () => {
    if (clientes.length === 0) {
      toast.error('No hay clientes para exportar')
      return
    }

    const data = clientes.map((c) => ({
      'Tipo Doc': c.tipo_documento_abreviatura || c.tipo_documento_id || '',
      'N° Documento': c.numero_documento,
      'Nombre / Razón Social': c.nombre_razon_social,
      'Dirección': c.direccion_1 || '',
      'Teléfono': c.telefono_1 || '',
      'Email': c.email_1 || '',
      'Límite Crédito (S/)': Number(c.limite_credito || 0).toFixed(2),
      'Saldo Utilizado (S/)': Number(c.saldo_utilizado || 0).toFixed(2),
      'Días Crédito': c.dias_credito_pactado || 30,
      'Estado Crédito': c.estado_credito || 'NORMAL',
    }))

    exportToExcel(data, 'clientes', 'Clientes')
  }

  const handleOpenNew = () => {
    setSelectedCliente(null)
    setIsModalOpen(true)
  }

  const handleOpenEdit = (cliente) => {
    setSelectedCliente(cliente)
    setIsModalOpen(true)
  }

  const handleSolicitarEliminar = (cliente) => {
    setClienteAEliminar(cliente)
    setEliminarModalOpen(true)
  }

  const handleConfirmarEliminar = async () => {
    if (!clienteAEliminar) return
    setIsDeleting(true)
    const res = await clienteController.delete(clienteAEliminar.id)
    setIsDeleting(false)

    if (res.success) {
      toast.success(res.message || 'Cliente eliminado correctamente')
      setEliminarModalOpen(false)
      setClienteAEliminar(null)
      loadClientes()
    } else {
      toast.error(res.message || 'Error al eliminar el cliente')
    }
  }

  const handleSaveModal = async (formData) => {
    setIsProcessing(true)
    let res
    if (selectedCliente) {
      res = await clienteController.update(selectedCliente.id, formData)
    } else {
      res = await clienteController.create(formData)
    }

    if (res.success) {
      setIsModalOpen(false)
      toast.success(res.message || (selectedCliente ? 'Cliente actualizado' : 'Cliente registrado exitosamente'))
      loadClientes()
    } else {
      toast.error(res.message || 'Error al procesar el cliente')
    }
    setIsProcessing(false)
  }

  // Columnas para TanStack DataTable
  const columns = useMemo(() => [
,
    {
      id: 'acciones',
      header: 'Acciones',
      cell: ({ row }) => (
        <ActionCell>
          <Can I="editar" a="clientes">
            <EditRowButton
              onClick={() => handleOpenEdit(row.original)}
              title="Editar Cliente"
            />
          </Can>
          <Can I="eliminar" a="clientes">
            <DeleteRowButton
              onClick={() => handleSolicitarEliminar(row.original)}
              title="Eliminar Cliente"
            />
          </Can>
        </ActionCell>
      ),
      enableColumnFilter: false,
      enableSorting: false
    },
    {
      accessorKey: 'numero_documento',
      header: 'Documento',
      cell: ({ row }) => {
        const c = row.original
        const badgeColor = c.tipo_documento_id === '6' 
          ? 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-400 border-purple-200 dark:border-purple-800'
          : 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800'

        return (
          <div className="flex items-center gap-1.5">
            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border uppercase ${badgeColor}`}>
              {c.tipo_documento_abreviatura || (c.tipo_documento_id === '6' ? 'RUC' : 'DNI')}
            </span>
            <span className="font-mono text-xs font-semibold tracking-wider text-slate-800 dark:text-slate-200">
              {c.numero_documento}
            </span>
          </div>
        )
      },
      size: 160
    },
    {
      accessorKey: 'nombre_razon_social',
      header: 'Cliente / Razón Social',
      cell: info => (
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-800 dark:text-slate-100 leading-snug">
            {info.getValue()}
          </span>
        </div>
      ),
      size: 280
    },
    {
      accessorKey: 'direccion_1',
      header: 'Dirección',
      cell: info => (
        <span className="text-xs text-slate-600 dark:text-slate-400 truncate max-w-xs block" title={info.getValue() || ''}>
          {info.getValue() || <span className="text-slate-400 italic">No especificada</span>}
        </span>
      ),
      size: 220
    },
    {
      id: 'contacto',
      header: 'Contacto',
      cell: ({ row }) => {
        const { telefono_1, email_1 } = row.original
        return (
          <div className="flex flex-col gap-0.5 text-xs">
            {telefono_1 && (
              <span className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
                <PhoneIcon className="h-3 w-3 shrink-0 text-slate-400" /> {telefono_1}
              </span>
            )}
            {email_1 && (
              <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400 truncate max-w-[170px]" title={email_1}>
                <EnvelopeIcon className="h-3 w-3 shrink-0 text-slate-400" /> {email_1}
              </span>
            )}
            {!telefono_1 && !email_1 && (
              <span className="text-slate-400 italic">Sin datos de contacto</span>
            )}
          </div>
        )
      },
      size: 180
    },
    {
      id: 'credito',
      header: 'Crédito y Saldo',
      cell: ({ row }) => {
        const { limite_credito, saldo_utilizado, saldo_disponible } = row.original
        const hasCredito = Number(limite_credito || 0) > 0

        if (!hasCredito) {
          return <span className="text-xs text-slate-400 italic">Sin línea de crédito</span>
        }

        return (
          <div className="flex flex-col text-xs font-mono">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Límite: S/ {Number(limite_credito).toFixed(2)}
            </span>
            <span className="text-[11px] text-emerald-600 dark:text-emerald-400">
              Disp: S/ {Number(saldo_disponible || 0).toFixed(2)}
            </span>
          </div>
        )
      },
      size: 160,
      enableColumnFilter: false
    },
    {
      accessorKey: 'estado_credito',
      header: 'Estado Crédito',
      cell: info => {
        const estado = info.getValue() || 'NORMAL'
        let color = 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400'
        if (estado === 'OBSERVADO') color = 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400'
        if (estado === 'BLOQUEADO') color = 'bg-rose-50 dark:bg-rose-900/30 text-rose-700 dark:text-rose-400'

        return (
          <div className="flex justify-center">
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${color}`}>
              {estado}
            </span>
          </div>
        )
      },
      size: 120,
      enableColumnFilter: false
    }
  ], [])

  return (
    <div className="space-y-6 p-6">
      {/* ── ENCABEZADO MODULAR GLOBAL (PageHeader) ── */}
      <PageHeader
        title="Clientes"
        actions={
          <>
            <RefreshButton
              onClick={loadClientes}
              loading={loading}
              title="Actualizar listado de clientes"
            />
            <Can I="ver" a="clientes">
              <ExportExcelButton
                onClick={handleExport}
                disabled={loading || clientes.length === 0}
                label="Excel"
                title="Exportar listado a Excel"
              />
            </Can>
            <Can I="crear" a="clientes">
              <NewButton
                onClick={handleOpenNew}
                label="Nuevo Cliente"
                title="Registrar nuevo cliente"
              />
            </Can>
          </>
        }
      />

      {/* ── CONTENEDOR IN-PLACE CON TRANSICIÓN ANIMADA DE ActionSection ── */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden transition-all duration-300">
        {isModalOpen ? (
          <ClienteModal
            isOpen={isModalOpen}
            onClose={() => {
              setIsModalOpen(false)
              setSelectedCliente(null)
            }}
            onSave={handleSaveModal}
            cliente={selectedCliente}
            tiposDocumento={tiposDocumento}
            isProcessing={isProcessing}
            variant="inline"
          />
        ) : (
          <div className="transition-all duration-300 ease-in-out opacity-100 translate-y-0">
            {loading ? (
              <div className="flex flex-col items-center justify-center h-64">
                <div className="w-8 h-8 border-4 border-[#01a59c] border-t-transparent rounded-full animate-spin"></div>
                <p className="mt-4 text-slate-500 font-medium">Cargando directorio de clientes...</p>
              </div>
            ) : (
              <DataTable data={clientes} columns={columns} pagination={true} />
            )}
          </div>
        )}
      </div>

      {/* ── MODAL MODERNO DE CONFIRMACIÓN DE ELIMINACIÓN ── */}
      <Modal
        isOpen={eliminarModalOpen}
        onClose={() => {
          if (!isDeleting) {
            setEliminarModalOpen(false)
            setClienteAEliminar(null)
          }
        }}
        title="Confirmar Eliminación de Cliente"
        size="md"
        confirmText={isDeleting ? 'Eliminando...' : 'Sí, eliminar'}
        cancelText="Cancelar"
        isProcessing={isDeleting}
        onConfirm={handleConfirmarEliminar}
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 text-amber-600 dark:text-amber-400">
            <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-full shrink-0">
              <ExclamationTriangleIcon className="h-6 w-6" />
            </div>
            <div>
              <h4 className="font-semibold text-slate-900 dark:text-white">
                ¿Está seguro de eliminar a este cliente?
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                El cliente <strong>&quot;{clienteAEliminar?.nombre_razon_social}&quot;</strong> ({clienteAEliminar?.numero_documento}) será dado de baja del directorio. Esta acción puede afectar la emisión rápida de comprobantes si tiene transacciones recientes asociadas.
              </p>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  )
}
