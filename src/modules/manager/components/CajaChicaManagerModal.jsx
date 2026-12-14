import { useState, useEffect, useMemo } from 'react'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import { cajaChicaController } from '../../cajaChica/controllers/cajaChicaController.js'
import { usuarioController } from '../controllers/usuario.js'
import { sucursalController } from '../controllers/sucursal.js'
import { useAuthStore } from '../../../store/useAuthStore.js'
import { toast } from '../../../utils/toast.js'

const MONEDA_OPTIONS = [
  { value: 'PEN', label: 'Soles (PEN)', sublabel: 'S/' },
  { value: 'USD', label: 'Dólares (USD)', sublabel: '$' }
]

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 bg-slate-50/60 dark:bg-slate-800/70 border-2 border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 transition-all'

export default function CajaChicaManagerModal({ isOpen, onClose, cajaEdit = null, onSuccess, variant = 'modal' }) {
  const isEditing = Boolean(cajaEdit)
  const { user } = useAuthStore()
  const activeBranchId = user?.active_acceso?.branch_id || ''
  const esSuperAdmin = Boolean(user?.es_super_admin)

  const [usuarios, setUsuarios] = useState([])
  const [sucursales, setSucursales] = useState([])
  const [branchId, setBranchId] = useState('')
  const [identificadorCaja, setIdentificadorCaja] = useState('')
  const [nombre, setNombre] = useState('')
  const [usuarioResponsableId, setUsuarioResponsableId] = useState('')
  const [monedaId, setMonedaId] = useState('PEN')
  const [montoFondoFijo, setMontoFondoFijo] = useState('')
  const [montoInicial, setMontoInicial] = useState('')
  const [montoMaximoGasto, setMontoMaximoGasto] = useState('')
  const [montoMinimoSustento, setMontoMinimoSustento] = useState('')
  const [porcentajeAlerta, setPorcentajeAlerta] = useState('20')
  const [motivo, setMotivo] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    usuarioController.getAll().then((res) => {
      if (res.success) setUsuarios(res.data || [])
    })
    if (esSuperAdmin) {
      sucursalController.getAll().then((res) => {
        if (res.success) {
          const list = res.data || []
          setSucursales(list)
          if (!cajaEdit && !activeBranchId && list.length > 0) {
            setBranchId((prev) => prev || list[0].id)
          }
        }
      })
    }
    if (cajaEdit) {
      setBranchId(cajaEdit.branch_id || activeBranchId || '')
      setIdentificadorCaja(cajaEdit.identificador_caja || '')
      setNombre(cajaEdit.nombre || '')
      setUsuarioResponsableId(cajaEdit.usuario_responsable_id || cajaEdit.usuario_id || '')
      setMonedaId(cajaEdit.moneda_id || 'PEN')
      setMontoFondoFijo(String(cajaEdit.monto_fondo_fijo ?? ''))
      setMontoInicial('')
      setMontoMaximoGasto(String(cajaEdit.monto_maximo_gasto ?? '0'))
      setMontoMinimoSustento(String(cajaEdit.monto_minimo_sustento ?? '0'))
      setPorcentajeAlerta(String(cajaEdit.porcentaje_alerta_reposicion ?? '20'))
      setMotivo('')
    } else {
      setBranchId(activeBranchId || '')
      setIdentificadorCaja('')
      setNombre('')
      setUsuarioResponsableId('')
      setMonedaId('PEN')
      setMontoFondoFijo('')
      setMontoInicial('')
      setMontoMaximoGasto('0')
      setMontoMinimoSustento('0')
      setPorcentajeAlerta('20')
      setMotivo('')
    }
  }, [isOpen, cajaEdit, activeBranchId, esSuperAdmin])

  const usuarioOptions = useMemo(
    () =>
      usuarios.map((u) => ({
        value: u.id,
        label: u.nombre_completo || u.nombre || u.usuario,
        sublabel: u.usuario || ''
      })),
    [usuarios]
  )

  const sucursalOptions = useMemo(
    () =>
      sucursales.map((s) => ({
        value: s.id,
        label: s.sucursal_nombre || s.nombre_comercial || s.razon_social,
        sublabel: s.empresa_razon_social || s.ruc || ''
      })),
    [sucursales]
  )

  const handleConfirm = async () => {
    if (esSuperAdmin && !isEditing && !branchId) {
      toast.error('Sucursal requerida', 'Seleccione la sucursal a la que pertenecerá la caja chica.')
      return
    }
    const idenTrim = identificadorCaja.trim().toUpperCase()
    if (!idenTrim) {
      toast.error('Identificador requerido', 'Ingrese un identificador único de caja chica (ej. CC-001).')
      return
    }
    if (!nombre.trim()) {
      toast.error('Nombre requerido', 'Ingrese el nombre de la caja chica.')
      return
    }
    const fondoNum = Number(montoFondoFijo || 0)
    if (!Number.isFinite(fondoNum) || fondoNum <= 0) {
      toast.error('Fondo fijo inválido', 'El monto de fondo fijo debe ser mayor a 0.')
      return
    }
    if (!isEditing && montoInicial !== '') {
      const iniNum = Number(montoInicial)
      if (!Number.isFinite(iniNum) || iniNum < 0 || iniNum > fondoNum) {
        toast.error('Fondeo inicial inválido', 'El fondeo inicial debe estar entre 0 y el monto del fondo fijo.')
        return
      }
    }
    const maxGastoNum = Number(montoMaximoGasto || 0)
    const minSustentoNum = Number(montoMinimoSustento || 0)
    if (!Number.isFinite(maxGastoNum) || maxGastoNum < 0 || !Number.isFinite(minSustentoNum) || minSustentoNum < 0) {
      toast.error('Política inválida', 'Los topes operativos de gasto y sustento no pueden ser negativos.')
      return
    }
    const pctNum = Number(porcentajeAlerta || 0)
    if (!Number.isInteger(pctNum) || pctNum < 0 || pctNum > 100) {
      toast.error('Porcentaje inválido', 'El porcentaje de alerta debe ser un entero entre 0 y 100.')
      return
    }

    const payloadBase = {
      identificador_caja: idenTrim,
      nombre: nombre.trim(),
      usuario_responsable_id: usuarioResponsableId || undefined,
      moneda_id: monedaId || 'PEN',
      monto_fondo_fijo: fondoNum,
      monto_maximo_gasto: maxGastoNum,
      monto_minimo_sustento: minSustentoNum,
      porcentaje_alerta_reposicion: pctNum
    }

    setIsSubmitting(true)
    const res = isEditing
      ? await cajaChicaController.ajustarFondoFijo(cajaEdit.id, {
        ...payloadBase,
        ...(branchId ? { branch_id: branchId } : {}),
        motivo: motivo.trim() || 'Ajuste administrativo de caja chica'
      })
      : await cajaChicaController.crearCaja({
        ...payloadBase,
        ...(branchId ? { branch_id: branchId } : {}),
        monto_inicial: montoInicial !== '' ? Number(montoInicial) : fondoNum
      })
    setIsSubmitting(false)

    if (res.success) {
      toast.success(
        isEditing ? 'Caja chica actualizada' : 'Caja chica creada',
        `Fondo ${idenTrim} guardado correctamente.`
      )
      onSuccess?.()
      onClose()
    } else {
      toast.error('Error al guardar caja chica', res.message)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant={variant}
      size="lg"
      title={isEditing ? `Editar Caja Chica · ${cajaEdit?.identificador_caja || ''}` : 'Nueva Caja Chica'}
      subtitle="Configuración administrativa de fondo fijo, responsable y políticas operativas"
      confirmText={isEditing ? 'Guardar Cambios' : 'Crear Caja Chica'}
      onConfirm={handleConfirm}
      isProcessing={isSubmitting}
    >
      <div className="space-y-5 text-sm">
        {esSuperAdmin && (
          <SearchableSelect
            label="Sucursal *"
            options={sucursalOptions}
            value={branchId}
            onChange={(v) => setBranchId(v || '')}
            placeholder="Seleccionar sucursal..."
            allowEmpty={false}
            disabled={isEditing}
          />
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Identificador Único *
            </label>
            <input
              type="text"
              value={identificadorCaja}
              onChange={(e) => setIdentificadorCaja(e.target.value.toUpperCase())}
              placeholder="Ej. CC-001"
              maxLength={30}
              className={`${INPUT_CLASS}  font-bold uppercase`}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Nombre de Caja *
            </label>
            <input
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej. Caja Chica Administración / Tienda 1"
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <SearchableSelect
            label="Responsable Asignado"
            options={usuarioOptions}
            value={usuarioResponsableId}
            onChange={setUsuarioResponsableId}
            placeholder="Seleccionar usuario..."
            emptyOptionLabel="-- Usuario actual --"
          />
          <SearchableSelect
            label="Moneda *"
            options={MONEDA_OPTIONS}
            value={monedaId}
            onChange={(v) => setMonedaId(v || 'PEN')}
            allowEmpty={false}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Monto Fijo *
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={montoFondoFijo}
              onChange={(e) => setMontoFondoFijo(e.target.value)}
              placeholder="500.00"
              className={`${INPUT_CLASS}  font-bold`}
            />
          </div>
          {!isEditing && (
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Monto Inicial (Opcional)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={montoInicial}
                onChange={(e) => setMontoInicial(e.target.value)}
                placeholder="Igual al monto del fondo fijo"
                className={`${INPUT_CLASS}`}
              />
            </div>
          )}
        </div>

        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Políticas Operativas
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Tope Máx. por Gasto (0 = libre)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={montoMaximoGasto}
                onChange={(e) => setMontoMaximoGasto(e.target.value)}
                className={`${INPUT_CLASS} `}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Mín. Sustento Oblig. (0 = opcional)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={montoMinimoSustento}
                onChange={(e) => setMontoMinimoSustento(e.target.value)}
                className={`${INPUT_CLASS} `}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                % Alerta Reposición
              </label>
              <input
                type="number"
                step="1"
                min="0"
                max="100"
                value={porcentajeAlerta}
                onChange={(e) => setPorcentajeAlerta(e.target.value)}
                className={`${INPUT_CLASS} `}
              />
            </div>
          </div>
        </div>

        {isEditing && (
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Motivo del ajuste
            </label>
            <input
              type="text"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ej. Cambio de responsable o incremento de fondo..."
              className={INPUT_CLASS}
            />
          </div>
        )}
      </div>
    </Modal>
  )
}
