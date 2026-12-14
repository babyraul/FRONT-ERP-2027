import { useState, useEffect, useMemo } from 'react'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import { BuildingLibraryIcon } from '@heroicons/react/24/outline'
import { useAuthStore } from '../../../store/useAuthStore'
import { sucursalController } from '../controllers/sucursal.js'

const MONEDA_OPTIONS = [
  { value: 'PEN', label: 'PEN - Soles (S/)' },
  { value: 'USD', label: 'USD - Dólares ($)' }
]

const inputClass =
  'w-full px-3.5 py-2.5 bg-slate-50/60 dark:bg-slate-800/60 border-2 border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 transition-all'

export default function BancoModal({
  isOpen,
  onClose,
  onSave,
  banco = null,
  variant = 'inline'
}) {
  const isEditing = Boolean(banco?.id)
  const { user } = useAuthStore()
  const isSuperAdmin = Boolean(user?.es_super_admin)

  const [sucursales, setSucursales] = useState([])
  const [formData, setFormData] = useState({
    banco: '',
    titular: '',
    numero_cuenta: '',
    cci: '',
    tipo_moneda: 'PEN',
    es_detraccion: false,
    activo: true,
    branch_id: ''
  })
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (isOpen && isSuperAdmin) {
      sucursalController.getAll().then((res) => {
        if (res.success) setSucursales(res.data || [])
      })
    }
  }, [isOpen, isSuperAdmin])

  useEffect(() => {
    if (isOpen) {
      setFormData({
        banco: banco?.banco || '',
        titular: banco?.titular || '',
        numero_cuenta: banco?.numero_cuenta || '',
        cci: banco?.cci || '',
        tipo_moneda: banco?.tipo_moneda || 'PEN',
        es_detraccion: Boolean(banco?.es_detraccion),
        activo: banco ? Boolean(banco.activo) : true,
        branch_id: banco?.branch_id ?? user?.branch_id ?? ''
      })
      setErrors({})
      setSaving(false)
    }
  }, [isOpen, banco, user?.branch_id])

  const sucursalOptions = useMemo(
    () =>
      sucursales.map((s) => ({
        value: s.id,
        label: s.sucursal_nombre || s.nombre_comercial || s.razon_social,
        sublabel: s.ruc
      })),
    [sucursales]
  )

  const normalizedCci = useMemo(
    () => String(formData.cci || '').replace(/[\s-]+/g, '').trim(),
    [formData.cci]
  )

  const validate = () => {
    const nextErrors = {}
    if (!formData.banco.trim()) {
      nextErrors.banco = 'El nombre del banco es obligatorio'
    } else if (formData.banco.trim().length > 100) {
      nextErrors.banco = 'Máximo 100 caracteres'
    }

    if (!formData.titular.trim()) {
      nextErrors.titular = 'El titular de la cuenta es obligatorio'
    } else if (formData.titular.trim().length > 150) {
      nextErrors.titular = 'Máximo 150 caracteres'
    }

    if (!formData.numero_cuenta.trim()) {
      nextErrors.numero_cuenta = 'El número de cuenta es obligatorio'
    } else if (formData.numero_cuenta.trim().length > 100) {
      nextErrors.numero_cuenta = 'Máximo 100 caracteres'
    }

    if (normalizedCci && !/^\d{20}$/.test(normalizedCci)) {
      nextErrors.cci = 'El CCI debe tener exactamente 20 dígitos numéricos'
    }

    if (formData.es_detraccion && formData.tipo_moneda !== 'PEN') {
      nextErrors.es_detraccion = 'Las cuentas de detracción solo admiten moneda PEN'
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validate()) return

    setSaving(true)
    try {
      const payload = {
        banco: formData.banco.trim(),
        titular: formData.titular.trim(),
        numero_cuenta: formData.numero_cuenta.trim(),
        cci: normalizedCci || null,
        tipo_moneda: formData.tipo_moneda,
        es_detraccion: formData.tipo_moneda === 'PEN' ? Boolean(formData.es_detraccion) : false,
        activo: Boolean(formData.activo)
      }
      if (isSuperAdmin) {
        payload.branch_id = formData.branch_id || null
      }
      await onSave(payload)
    } finally {
      setSaving(false)
    }
  }

  const handleMonedaChange = (val) => {
    const nextMoneda = val || 'PEN'
    setFormData((prev) => ({
      ...prev,
      tipo_moneda: nextMoneda,
      es_detraccion: nextMoneda !== 'PEN' ? false : prev.es_detraccion
    }))
    if (nextMoneda !== 'PEN') {
      setErrors((prev) => ({ ...prev, es_detraccion: undefined }))
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Editar Cuenta Bancaria' : 'Nueva Cuenta Bancaria'}
      subtitle={
        isEditing
          ? `Modificando ${banco?.banco} (${banco?.numero_cuenta})`
          : 'Registra una cuenta bancaria o de detracción para la sucursal activa'
      }
      variant={variant}
      size="lg"
      confirmButtonId="banco-form"
      confirmText={isEditing ? 'Actualizar Cuenta' : 'Guardar Cuenta'}
      isProcessing={saving}
    >
      <form id="banco-form" onSubmit={handleSubmit} className="space-y-5">
        <div className="flex items-center gap-3 p-3.5 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200/70 dark:border-teal-800/50">
          <div className="p-2 rounded-lg bg-[#01a59c]/15 text-[#01a59c] shrink-0">
            <BuildingLibraryIcon className="h-5 w-5" />
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Las cuentas registradas estarán disponibles en Compras, Cuentas por Pagar, Cuentas por Cobrar y Caja Chica según su moneda y estado activo.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
              Entidad Bancaria <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={formData.banco}
              onChange={(e) => setFormData((prev) => ({ ...prev, banco: e.target.value }))}
              placeholder="Ej: BCP, BBVA, Interbank, Banco de la Nación"
              maxLength={100}
              className={inputClass}
            />
            {errors.banco && <p className="text-[11px] text-rose-500 font-semibold mt-1">{errors.banco}</p>}
          </div>

          <div>
            <SearchableSelect
              label="Moneda *"
              options={MONEDA_OPTIONS}
              value={formData.tipo_moneda}
              onChange={handleMonedaChange}
              allowEmpty={false}
              placeholder="Seleccione moneda..."
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
            Titular de la Cuenta <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            value={formData.titular}
            onChange={(e) => setFormData((prev) => ({ ...prev, titular: e.target.value }))}
            placeholder="Ej: MI EMPRESA S.A.C. o Juan Pérez"
            maxLength={150}
            className={inputClass}
          />
          {errors.titular && <p className="text-[11px] text-rose-500 font-semibold mt-1">{errors.titular}</p>}
        </div>

        {isSuperAdmin && (
          <div>
            <SearchableSelect
              label="Sucursal (Opcional para Super Admin)"
              options={sucursalOptions}
              value={formData.branch_id}
              onChange={(val) => setFormData((prev) => ({ ...prev, branch_id: val || '' }))}
              allowEmpty={true}
              emptyOptionLabel="-- Global / Todas las sucursales --"
              placeholder="Seleccione una sucursal..."
            />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
              Número de Cuenta <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={formData.numero_cuenta}
              onChange={(e) => setFormData((prev) => ({ ...prev, numero_cuenta: e.target.value }))}
              placeholder="Ej: 191-23456789-0-12"
              maxLength={100}
              className={inputClass}
            />
            {errors.numero_cuenta && (
              <p className="text-[11px] text-rose-500 font-semibold mt-1">{errors.numero_cuenta}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5 flex items-center justify-between">
              <span>CCI (Código de Cuenta Interbancario)</span>
              {normalizedCci && (
                <span
                  className={`text-[11px] font-semibold ${
                    normalizedCci.length === 20 ? 'text-emerald-600' : 'text-amber-600'
                  }`}
                >
                  {normalizedCci.length}/20 dígitos
                </span>
              )}
            </label>
            <input
              type="text"
              value={formData.cci}
              onChange={(e) => setFormData((prev) => ({ ...prev, cci: e.target.value }))}
              placeholder="20 dígitos numéricos (opcional)"
              maxLength={30}
              className={inputClass}
            />
            {errors.cci && <p className="text-[11px] text-rose-500 font-semibold mt-1">{errors.cci}</p>}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <label
            className={`flex items-start gap-3 p-3.5 rounded-xl border-2 transition-all ${
              formData.tipo_moneda !== 'PEN'
                ? 'border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-900/40 opacity-60 cursor-not-allowed'
                : formData.es_detraccion
                ? 'border-[#01a59c] bg-teal-50/50 dark:bg-teal-950/20 cursor-pointer'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 cursor-pointer'
            }`}
          >
            <input
              type="checkbox"
              checked={formData.es_detraccion}
              disabled={formData.tipo_moneda !== 'PEN'}
              onChange={(e) => setFormData((prev) => ({ ...prev, es_detraccion: e.target.checked }))}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#01a59c] focus:ring-[#01a59c]"
            />
            <div>
              <span className="block text-xs font-bold text-slate-800 dark:text-slate-100">
                Cuenta de Detracciones (SPOT)
              </span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {formData.tipo_moneda !== 'PEN'
                  ? 'Solo disponible para cuentas en Soles (PEN).'
                  : 'Marca esta opción si corresponde al Banco de la Nación para detracciones.'}
              </span>
              {errors.es_detraccion && (
                <span className="block text-[11px] text-rose-500 font-semibold mt-1">
                  {errors.es_detraccion}
                </span>
              )}
            </div>
          </label>

          {isEditing && (
            <label
              className={`flex items-start gap-3 p-3.5 rounded-xl border-2 cursor-pointer transition-all ${
                formData.activo
                  ? 'border-emerald-500/50 bg-emerald-50/40 dark:bg-emerald-950/20'
                  : 'border-rose-300 dark:border-rose-800 bg-rose-50/40 dark:bg-rose-950/20'
              }`}
            >
              <input
                type="checkbox"
                checked={formData.activo}
                onChange={(e) => setFormData((prev) => ({ ...prev, activo: e.target.checked }))}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#01a59c] focus:ring-[#01a59c]"
              />
              <div>
                <span className="block text-xs font-bold text-slate-800 dark:text-slate-100">
                  Cuenta Activa
                </span>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Las cuentas suspendidas no aparecen en selectores de pago, pero conservan su historial.
                </span>
              </div>
            </label>
          )}
        </div>
      </form>
    </Modal>
  )
}
