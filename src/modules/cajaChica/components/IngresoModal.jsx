import { useState, useEffect, useMemo } from 'react'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import { cajaChicaController } from '../controllers/cajaChicaController.js'
import tablasFijasService from '../../../utils/tablasFijas.js'
import { toast } from '../../../utils/toast.js'

const TIPOS_INGRESO = [
  { value: 'REEMBOLSO', label: 'REEMBOLSO (Reposición de Fondo)' },
  { value: 'DEVOLUCION', label: 'DEVOLUCION (Vuelto / Reintegro)' }
]

const ORIGENES_REPOSICION = [
  { value: 'CAJA_TURNO', label: 'CAJA_TURNO (Caja POS abierta)' },
  { value: 'BANCO', label: 'BANCO (Transferencia / Depósito)' },
  { value: 'EXTERNO', label: 'EXTERNO (Gerencia / Efectivo externo)' }
]

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 bg-slate-50/60 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 text-xs'
const LABEL_CLASS = 'block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1'

export default function IngresoModal({ isOpen, onClose, sesion, caja = null, onSuccess, variant = 'inline' }) {
  const [metodos, setMetodos] = useState([])
  const [bancos, setBancos] = useState([])

  const [tipoIngreso, setTipoIngreso] = useState('REEMBOLSO')
  const [origenReposicion, setOrigenReposicion] = useState('EXTERNO')
  const [total, setTotal] = useState('')
  const [concepto, setConcepto] = useState('')
  const [metodoPagoId, setMetodoPagoId] = useState('01')
  const [bancoId, setBancoId] = useState('')
  const [numeroOperacion, setNumeroOperacion] = useState('')
  const [observacion, setObservacion] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    const saldoActualSesion = sesion
      ? Number(sesion.monto_inicial || 0) + Number(sesion.monto_reembolsado || 0) - Number(sesion.monto_gastado || 0)
      : 0
    const fondoFijo = Number(caja?.monto_fondo_fijo ?? sesion?.monto_fondo_fijo ?? 0)
    const sugerido = fondoFijo > saldoActualSesion ? (fondoFijo - saldoActualSesion).toFixed(2) : ''

    setTipoIngreso('REEMBOLSO')
    setOrigenReposicion('EXTERNO')
    setTotal(sugerido)
    setConcepto(sugerido ? 'Reposición de fondo fijo' : '')
    setMetodoPagoId('01')
    setBancoId('')
    setNumeroOperacion('')
    setObservacion('')

    tablasFijasService.getTiposMetodoPago().then((res) => {
      if (res.success && Array.isArray(res.data)) {
        setMetodos(res.data)
        const ef = res.data.find(
          (m) => String(m.id) === '01' || String(m.id) === '1' || String(m.nombre || '').toUpperCase().includes('EFECTIVO')
        )
        if (ef) setMetodoPagoId(String(ef.id))
      }
    })
    cajaChicaController.listarBancos().then((res) => {
      if (res.success) setBancos(res.data || [])
    })
  }, [isOpen, sesion, caja])

  const metodoOptions = useMemo(
    () => metodos.map((m) => ({ value: String(m.id), label: m.nombre })),
    [metodos]
  )
  const bancoOptions = useMemo(
    () => bancos.map((b) => ({ value: b.id, label: b.banco, sublabel: `${b.numero_cuenta} (${b.tipo_moneda})` })),
    [bancos]
  )

  if (!sesion) return null

  const totalNum = Number(total || 0)
  const monedaCaja = String(caja?.moneda_id || 'PEN').toUpperCase()
  const simboloMoneda = monedaCaja === 'USD' ? 'US$' : 'S/'

  const handleConfirm = async () => {
    if (!Number.isFinite(totalNum) || totalNum <= 0) {
      toast.error('Monto inválido', `El importe debe ser mayor a ${simboloMoneda} 0.00.`)
      return
    }
    if (!concepto.trim()) {
      toast.error('Concepto obligatorio', 'Ingrese el motivo o concepto del ingreso.')
      return
    }
    if (tipoIngreso === 'REEMBOLSO' && origenReposicion === 'BANCO' && (!bancoId || !numeroOperacion.trim())) {
      toast.error('Datos bancarios requeridos', 'Seleccione cuenta bancaria e ingrese N° de operación.')
      return
    }

    setIsSubmitting(true)
    const res = await cajaChicaController.registrarIngreso(sesion.id, {
      tipo_movimiento: tipoIngreso,
      origen_reposicion: tipoIngreso === 'REEMBOLSO' ? origenReposicion : 'EXTERNO',
      total: totalNum,
      concepto: concepto.trim(),
      metodo_pago_id: origenReposicion === 'CAJA_TURNO' ? '01' : metodoPagoId,
      banco_id: bancoId || null,
      numero_operacion: numeroOperacion.trim() || null,
      observacion: observacion.trim() || null
    })
    setIsSubmitting(false)

    if (res.success) {
      toast.success('Ingreso registrado', `Movimiento por ${simboloMoneda} ${totalNum.toFixed(2)} guardado.`)
      onSuccess?.()
      onClose()
    } else {
      toast.error('Error al registrar ingreso', res.message)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant={variant}
      size="2xl"
      title="Registrar Reposición o Devolución"
      confirmText="Registrar Ingreso"
      onConfirm={handleConfirm}
      isProcessing={isSubmitting}
    >
      <div className="space-y-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={LABEL_CLASS}>Monto Total ({simboloMoneda}) *</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={total}
              onChange={(e) => setTotal(e.target.value)}
              placeholder="0.00"
              className={`${INPUT_CLASS} font-bold text-sm`}
            />
          </div>
          <SearchableSelect
            label="Tipo de Ingreso *"
            options={TIPOS_INGRESO}
            value={tipoIngreso}
            onChange={(v) => setTipoIngreso(v || 'REEMBOLSO')}
            allowEmpty={false}
          />
          {tipoIngreso === 'REEMBOLSO' ? (
            <SearchableSelect
              label="Origen Reposición *"
              options={ORIGENES_REPOSICION}
              value={origenReposicion}
              onChange={(v) => setOrigenReposicion(v || 'EXTERNO')}
              allowEmpty={false}
            />
          ) : (
            <SearchableSelect
              label="Método de Pago"
              options={metodoOptions}
              value={metodoPagoId}
              onChange={(v) => setMetodoPagoId(v || '01')}
              allowEmpty={false}
            />
          )}
        </div>

        {tipoIngreso === 'REEMBOLSO' && origenReposicion !== 'CAJA_TURNO' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SearchableSelect
              label="Método de Pago"
              options={metodoOptions}
              value={metodoPagoId}
              onChange={(v) => setMetodoPagoId(v || '01')}
              allowEmpty={false}
            />
          </div>
        )}

        <div>
          <label className={LABEL_CLASS}>Concepto *</label>
          <input
            type="text"
            value={concepto}
            onChange={(e) => setConcepto(e.target.value)}
            placeholder="Ej. Reposición de fondo fijo"
            className={INPUT_CLASS}
          />
        </div>

        {tipoIngreso === 'REEMBOLSO' && origenReposicion === 'BANCO' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <SearchableSelect
              label="Cuenta Bancaria *"
              options={bancoOptions}
              value={bancoId}
              onChange={setBancoId}
              placeholder="Seleccione banco..."
              allowEmpty={false}
            />
            <div>
              <label className={LABEL_CLASS}>N° Operación / Voucher *</label>
              <input
                type="text"
                value={numeroOperacion}
                onChange={(e) => setNumeroOperacion(e.target.value)}
                placeholder="Ej. OP-12345"
                className={INPUT_CLASS}
              />
            </div>
          </div>
        )}

        <div>
          <label className={LABEL_CLASS}>Observación (opcional)</label>
          <input
            type="text"
            value={observacion}
            onChange={(e) => setObservacion(e.target.value)}
            placeholder="Detalle adicional..."
            className={INPUT_CLASS}
          />
        </div>
      </div>
    </Modal>
  )
}
