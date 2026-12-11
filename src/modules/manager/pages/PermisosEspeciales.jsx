import { useEffect, useState, useCallback, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeftIcon,
  KeyIcon,
  PencilIcon,
  TrashIcon,
  SparklesIcon,
  ShieldCheckIcon
} from '@heroicons/react/24/outline'
import PageHeader from '../../../components/ui/PageHeader.jsx'
import { DataTable } from '../../../components/ui/DataTable.jsx'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import Can from '../../../components/ui/Can.jsx'
import ModalConfirmacion from '../../../components/ui/ModalConfirmacion.jsx'
import Button from '../../../components/ui/Button.jsx'
import {
  NewButton,
  ExportExcelButton,
  RefreshButton,
  SearchButton,
  ActionCell
} from '../../../components/ui/ActionButtons.jsx'
import { permisoController } from '../controllers/permiso.js'
import { moduloController } from '../controllers/modulo.js'
import { exportToExcel } from '../../../utils/exportExcel.js'
import { toast } from '../../../utils/toast.js'
import { useRefresh } from '../../../hooks/useRefresh.js'

const CRUD_ACTIONS = ['ver', 'crear', 'editar', 'eliminar']

function checkEsEspecial(codigo = '', moduloCodigo = '') {
  const parts = String(codigo).toLowerCase().split('.')
  if (parts.length !== 2) return true
  const [prefijo, accion] = parts
  if (!CRUD_ACTIONS.includes(accion)) return true
  if (!moduloCodigo) return false
  const modNorm = String(moduloCodigo).toLowerCase()
  return !(prefijo === modNorm || prefijo === modNorm.replace(/-/g, '_'))
}

export default function PermisosEspeciales() {
  const [permisos, setPermisos] = useState([])
  const [modulos, setModulos] = useState([])
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)

  // Filtros
  const [tipoFiltro, setTipoFiltro] = useState('especiales') // 'especiales' | 'todos' | 'crud'
  const [moduloFiltro, setModuloFiltro] = useState('')
  const [busq, setBusq] = useState('')

  // Modal inline Crear / Editar
  const [isModalOpen, setModalOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [permisoEdit, setPermisoEdit] = useState(null)
  const [formData, setFormData] = useState({
    modulo_id: '',
    codigo: '',
    nombre: '',
    descripcion: ''
  })

  const loadData = useCallback(async () => {
    setLoading(true)
    const [resPermisos, resModulos] = await Promise.all([
      permisoController.getAll(),
      moduloController.getAll()
    ])
    if (resPermisos.success) {
      setPermisos(resPermisos.data || [])
    } else {
      toast.error('Error al cargar permisos', resPermisos.message)
    }
    if (resModulos.success) {
      setModulos(resModulos.data || [])
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const { isLoading, handleRefresh } = useRefresh(loadData, loading)

  const modulosMap = useMemo(() => {
    const map = new Map()
    modulos.forEach((m) => map.set(String(m.id), m))
    return map
  }, [modulos])

  const moduloOptions = useMemo(() => {
    return modulos
      .filter((m) => m.tipo === 'MENU' || m.activo !== false)
      .map((m) => ({
        value: m.id,
        label: `${m.nombre} (${m.codigo})`,
        sublabel: m.tipo
      }))
  }, [modulos])

  const enrichedPermisos = useMemo(() => {
    return permisos.map((p) => {
      const mod = modulosMap.get(String(p.modulo_id))
      const modCodigo = p.modulo_codigo || mod?.codigo || ''
      const modNombre = p.modulo_nombre || mod?.nombre || 'Sin módulo'
      const esEspecial =
        typeof p.es_especial === 'boolean'
          ? p.es_especial
          : checkEsEspecial(p.codigo, modCodigo)
      return {
        ...p,
        modulo_codigo: modCodigo,
        modulo_nombre: modNombre,
        es_especial: esEspecial,
        roles_asignados: Number(p.roles_asignados || 0)
      }
    })
  }, [permisos, modulosMap])

  const filtered = useMemo(() => {
    let list = enrichedPermisos

    if (tipoFiltro === 'especiales') {
      list = list.filter((p) => p.es_especial)
    } else if (tipoFiltro === 'crud') {
      list = list.filter((p) => !p.es_especial)
    }

    if (moduloFiltro) {
      list = list.filter((p) => String(p.modulo_id) === String(moduloFiltro))
    }

    if (busq.trim()) {
      const q = busq.toLowerCase().trim()
      list = list.filter(
        (p) =>
          p.codigo?.toLowerCase().includes(q) ||
          p.nombre?.toLowerCase().includes(q) ||
          p.descripcion?.toLowerCase().includes(q) ||
          p.modulo_codigo?.toLowerCase().includes(q) ||
          p.modulo_nombre?.toLowerCase().includes(q)
      )
    }

    return list
  }, [enrichedPermisos, tipoFiltro, moduloFiltro, busq])

  const handleOpenNew = () => {
    const defaultModId = moduloFiltro || ''
    const mod = modulosMap.get(String(defaultModId))
    const prefix = mod?.codigo ? `${mod.codigo.toLowerCase().replace(/-/g, '_')}.` : ''
    setPermisoEdit(null)
    setFormData({
      modulo_id: defaultModId,
      codigo: prefix,
      nombre: '',
      descripcion: ''
    })
    setModalOpen(true)
  }

  const handleOpenEdit = (permiso) => {
    setPermisoEdit(permiso)
    setFormData({
      modulo_id: permiso.modulo_id || '',
      codigo: permiso.codigo || '',
      nombre: permiso.nombre || '',
      descripcion: permiso.descripcion || ''
    })
    setModalOpen(true)
  }

  const handleModuloFormChange = (val) => {
    const mod = modulosMap.get(String(val))
    setFormData((prev) => {
      let nextCodigo = prev.codigo
      if (!permisoEdit && mod?.codigo) {
        const prefix = `${mod.codigo.toLowerCase().replace(/-/g, '_')}.`
        const currentAction = prev.codigo.includes('.') ? prev.codigo.split('.').slice(1).join('_') : prev.codigo
        nextCodigo = `${prefix}${currentAction}`
      }
      return { ...prev, modulo_id: val, codigo: nextCodigo }
    })
  }

  const handleSave = async () => {
    if (!formData.modulo_id) {
      return toast.warning('Validación', 'Seleccione el módulo al que pertenece el permiso.')
    }
    const cleanCode = String(formData.codigo || '').trim().toLowerCase()
    if (!/^[a-z0-9_-]+\.[a-z0-9_]+$/.test(cleanCode)) {
      return toast.warning('Validación', 'El código debe tener formato prefijo.accion (ej: stock.ver_kardex).')
    }
    if (!formData.nombre.trim()) {
      return toast.warning('Validación', 'Ingrese el nombre descriptivo del permiso.')
    }

    setSaving(true)
    const payload = {
      modulo_id: formData.modulo_id,
      codigo: cleanCode,
      nombre: formData.nombre.trim(),
      descripcion: formData.descripcion.trim()
    }

    const res = permisoEdit
      ? await permisoController.update(permisoEdit.id, payload)
      : await permisoController.create(payload)

    setSaving(false)

    if (res.success) {
      toast.success(
        permisoEdit ? 'Permiso actualizado' : 'Permiso especial creado',
        `Código: ${cleanCode}`
      )
      setModalOpen(false)
      setPermisoEdit(null)
      loadData()
    } else {
      toast.error('No se pudo guardar', res.message)
    }
  }

  const [confirmPermiso, setConfirmPermiso] = useState(null)
  const [confirmLoading, setConfirmLoading] = useState(false)

  const handleDelete = (permiso) => {
    if (!permiso.es_especial) {
      return toast.warning('Protegido', 'Los permisos CRUD estándar no pueden eliminarse.')
    }
    setConfirmPermiso(permiso)
  }

  const confirmDelete = async () => {
    const permiso = confirmPermiso
    setConfirmLoading(true)
    const res = await permisoController.delete(permiso.id)
    setConfirmLoading(false)
    setConfirmPermiso(null)
    if (res.success) {
      toast.success('Eliminado', `Se eliminó ${permiso.codigo}`)
      loadData()
    } else {
      toast.error('Error al eliminar', res.message)
    }
  }

  const handleSyncCatalogo = async () => {
    setSyncing(true)
    const res = await permisoController.syncEspeciales()
    setSyncing(false)
    if (res.success) {
      toast.success('Catálogo sincronizado', res.message)
      loadData()
    } else {
      toast.error('Error al sincronizar', res.message)
    }
  }

  const handleExport = () => {
    const rows = filtered.map((p) => ({
      Módulo: `${p.modulo_nombre} (${p.modulo_codigo})`,
      Código: p.codigo,
      Nombre: p.nombre,
      Tipo: p.es_especial ? 'Especial' : 'CRUD Base',
      'Roles Asignados': p.roles_asignados,
      Descripción: p.descripcion || ''
    }))
    exportToExcel(rows, 'permisos_especiales', 'Permisos')
  }

  const columns = useMemo(
    () => [
      {
        accessorKey: 'codigo',
        header: 'Código RBAC',
        size: 210,
        cell: (info) => {
          const isEsp = info.row.original.es_especial
          return (
            <span
              className={`font-mono text-xs font-semibold px-2 py-0.5 rounded-md ${isEsp
                ? 'bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300'
                : 'bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300'
                }`}
            >
              {info.getValue()}
            </span>
          )
        }
      },
      {
        accessorKey: 'nombre',
        header: 'Nombre y Finalidad',
        size: 280,
        cell: (info) => (
          <div>
            <p className="font-semibold text-xs text-slate-800 dark:text-slate-100">
              {info.getValue()}
            </p>
            {info.row.original.descripcion && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-md">
                {info.row.original.descripcion}
              </p>
            )}
          </div>
        )
      },
      {
        accessorKey: 'modulo_nombre',
        header: 'Módulo',
        size: 180,
        cell: (info) => (
          <div className="flex flex-col">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
              {info.getValue()}
            </span>
            <span className="text-[10px] font-mono text-slate-400">
              {info.row.original.modulo_codigo}
            </span>
          </div>
        )
      },
      {
        accessorKey: 'es_especial',
        header: 'Clasificación',
        size: 120,
        cell: (info) =>
          info.getValue() ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300">
              <KeyIcon className="w-3 h-3" /> Especial
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              <ShieldCheckIcon className="w-3 h-3" /> CRUD Base
            </span>
          )
      },
      {
        accessorKey: 'roles_asignados',
        header: 'En Roles',
        size: 95,
        cell: (info) => (
          <div className="text-center">
            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
              {info.getValue()}
            </span>
          </div>
        )
      },
      {
        id: 'acciones',
        header: 'Acciones',
        size: 110,
        enableSorting: false,
        cell: (info) => {
          const row = info.row.original
          return (
            <ActionCell>
              <Can I="editar" a="roles">
                <button
                  type="button"
                  onClick={() => handleOpenEdit(row)}
                  className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/40 transition-colors cursor-pointer"
                  title="Editar permiso"
                >
                  <PencilIcon className="h-4 w-4" />
                </button>
              </Can>
              {row.es_especial && (
                <Can I="editar" a="roles">
                  <button
                    type="button"
                    onClick={() => handleDelete(row)}
                    className="p-1.5 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors cursor-pointer"
                    title="Eliminar permiso especial"
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </Can>
              )}
            </ActionCell>
          )
        }
      }
    ],
    []
  )

  const totalEspeciales = useMemo(
    () => enrichedPermisos.filter((p) => p.es_especial).length,
    [enrichedPermisos]
  )

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="Permisos Especiales del Sistema"
        subtitle={`${totalEspeciales} permisos especiales registrados · ${enrichedPermisos.length} permisos totales en BD`}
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
            <Link
              to="/roles"
              className="px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-[#01a59c] transition"
            >
              Asignar en Roles →
            </Link>

            <RefreshButton onClick={handleRefresh} loading={isLoading} title="Actualizar catálogo" />

            <Can I="editar" a="roles">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={SparklesIcon}
                disabled={syncing}
                onClick={handleSyncCatalogo}
                title="Sembrar/sincronizar en BD todos los permisos especiales oficiales del ERP"
              >
                {syncing ? 'Sincronizando...' : 'Sincronizar Oficiales'}
              </Button>
            </Can>

            <ExportExcelButton
              onClick={handleExport}
              disabled={isLoading || filtered.length === 0}
              label="Excel"
            />

            <Can I="editar" a="roles">
              <NewButton onClick={handleOpenNew} label="Nuevo Permiso Especial" />
            </Can>
          </>
        }
      />

      {!isModalOpen && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-4 flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-xl border border-slate-200 dark:border-slate-700">
            {[
              { id: 'especiales', label: `Especiales (${totalEspeciales})` },
              { id: 'todos', label: `Todos (${enrichedPermisos.length})` },
              { id: 'crud', label: 'CRUD Base' }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTipoFiltro(tab.id)}
                className={`flex-1 px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${tipoFiltro === tab.id
                  ? 'bg-white dark:bg-slate-900 text-[#01a59c] shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
                  }`}
              >
                {tab.label}
              </button>
            ))}
          </div>


          <div className="md:col-span-4 flex items-center gap-2">
            <input
              type="text"
              placeholder="Buscar por código (ej: stock.ver_kardex) o nombre..."
              value={busq}
              onChange={(e) => setBusq(e.target.value)}
              className="w-full px-3.5 py-2 bg-slate-50/60 dark:bg-slate-800/60 border-2 border-slate-200 dark:border-slate-700 rounded-xl focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 outline-none text-xs dark:text-white transition-all"
            />
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
        {isModalOpen ? (
          <Modal
            isOpen={isModalOpen}
            onClose={() => {
              setModalOpen(false)
              setPermisoEdit(null)
            }}
            onConfirm={handleSave}
            isProcessing={saving}
            confirmText={permisoEdit ? 'Actualizar Permiso' : 'Registrar Permiso Especial'}
            cancelText="Volver al Catálogo"
            backIcon="arrow"
            variant="inline"
            title={permisoEdit ? 'Editar Permiso' : 'Nuevo Permiso Especial'}
            subtitle="Define permisos atómicos más allá del CRUD básico (R10B) para asignarlos luego en Roles."
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <SearchableSelect
                  label="Módulo Asociado *"
                  options={moduloOptions}
                  value={formData.modulo_id}
                  onChange={handleModuloFormChange}
                  placeholder="Seleccione un módulo..."
                  allowEmpty={false}
                  disabled={Boolean(permisoEdit && !permisoEdit.es_especial)}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Código del Permiso (prefijo.accion) *
                </label>
                <input
                  type="text"
                  value={formData.codigo}
                  disabled={Boolean(permisoEdit && !permisoEdit.es_especial)}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      codigo: e.target.value.toLowerCase().replace(/[^a-z0-9_.-]/g, '')
                    }))
                  }
                  placeholder="ej: stock.ver_kardex"
                  className="w-full px-3.5 py-2.5 bg-slate-50/60 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-xl focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 outline-none text-xs font-mono text-slate-900 dark:text-white disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Nombre Descriptivo *
                </label>
                <input
                  type="text"
                  value={formData.nombre}
                  onChange={(e) => setFormData((prev) => ({ ...prev, nombre: e.target.value }))}
                  placeholder="ej: Ver Kárdex de productos"
                  className="w-full px-3.5 py-2.5 bg-slate-50/60 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-xl focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 outline-none text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Descripción / Regla de Negocio
                </label>
                <input
                  type="text"
                  value={formData.descripcion}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, descripcion: e.target.value }))
                  }
                  placeholder="ej: Permite abrir y consultar el historial Kárdex en el módulo Stock"
                  className="w-full px-3.5 py-2.5 bg-slate-50/60 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-xl focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 outline-none text-xs text-slate-900 dark:text-white"
                />
              </div>
            </div>
          </Modal>
        ) : (
          <DataTable
            data={filtered}
            columns={columns}
            pagination={true}
            loading={isLoading}
            emptyMessage="No se encontraron permisos con los filtros seleccionados."
          />
        )}
      </div>

      <ModalConfirmacion
        isOpen={!!confirmPermiso}
        onClose={() => !confirmLoading && setConfirmPermiso(null)}
        onConfirm={confirmDelete}
        title="¿Eliminar permiso especial?"
        message={confirmPermiso && (confirmPermiso.roles_asignados > 0
          ? `El permiso "${confirmPermiso.codigo}" está asignado a ${confirmPermiso.roles_asignados} rol(es). Se eliminará y retirará de esos roles.`
          : `Se eliminará permanentemente "${confirmPermiso.nombre}" (${confirmPermiso.codigo}).`)}
        confirmText="Eliminar"
        variant="danger"
        isLoading={confirmLoading}
      />
    </div>
  )
}
