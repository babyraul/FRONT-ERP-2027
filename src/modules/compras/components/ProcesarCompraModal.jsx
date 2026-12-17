import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CheckCircleIcon,
  BuildingLibraryIcon,
  TruckIcon,
} from '@heroicons/react/24/outline'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import Can from '../../../components/ui/Can.jsx'
import { comprasController } from '../controllers/comprasController.js'
import tablasFijasService from '../../../utils/tablasFijas.js'
import { calcularCronogramaCredito, getFechaLimaIso } from '../../../utils/Operaciones.js'
import { usePermission } from '../../../hooks/usePermission.js'
import { toast } from '../../../utils/toast.js'

const inputCls =
  'w-full px-3.5 py-2.5 bg-slate-50/60 dark:bg-slate-800/70 border-2 border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 outline-none transition-all'

export default function ProcesarCompraModal({
  isOpen,
  onClose,
  compra = null,
  catalogos = { almacenes: [], bancos: [] },
  onSuccess,
}) {
  const navigate = useNavigate()
  const { hasPermission } = usePermission()
  const canCajaTurno = hasPermission('cuepagar.pagar_desde_caja_turno')
  const canRecepcionar =
    hasPermission('listcompras.recepcionar') ||
    hasPermission('compras.recepcionar')

  const [step, setStep] = useState('pago') // 'pago' | 'confirmacion'
  const [tiposMetodoPago, setTiposMetodoPago] = useState([])

  const [tipoPago, setTipoPago] = useState('12')
  const [metodoPagoId, setMetodoPagoId] = useState('1')
  const [origenFondo, setOrigenFondo] = useState('BANCO')
  const [bancoId, setBancoId] = useState('')
  const [crearNuevoBanco, setCrearNuevoBanco] = useState(false)
  const [nuevoBancoNombre, setNuevoBancoNombre] = useState('')
  const [nuevoBancoCuenta, setNuevoBancoCuenta] = useState('')
  const [numeroOperacion, setNumeroOperacion] = useState('')
  const [cantCuotas, setCantCuotas] = useState('1')
  const [cantDias, setCantDias] = useState('30')
  const [observacion, setObservacion] = useState('')

  const [almacenId, setAlmacenId] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    let mounted = true
    tablasFijasService.getTiposMetodoPago().then((resMet) => {
      if (!mounted) return
      if (resMet.success) {
        setTiposMetodoPago(
          (resMet.data || []).filter(
            (m) => String(m.id) !== '4' && !String(m.nombre || '').toUpperCase().includes('CREDITO')
          )
        )
      }
    })
    return () => {
      mounted = false
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen || !compra) return
    setStep('pago')
    setTipoPago(String(compra.tipo_pago || '12') === '6' ? '6' : '12')
    setMetodoPagoId('1')
    setOrigenFondo('BANCO')
    setBancoId('')
    setCrearNuevoBanco(false)
    setNuevoBancoNombre('')
    setNuevoBancoCuenta('')
    setNumeroOperacion('')
    setCantCuotas('1')
    setCantDias('30')
    setObservacion(compra.observacion || '')
    setAlmacenId(catalogos?.almacenes?.[0]?.id || '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, compra?.id])

  useEffect(() => {
    if (isOpen && !almacenId && catalogos?.almacenes?.length > 0) {
      setAlmacenId(catalogos.almacenes[0].id)
    }
  }, [isOpen, almacenId, catalogos?.almacenes])

  const idMoneda = compra?.id_moneda || 'PEN'
  const totalCompra = Number(compra?.total || 0)
  const montoDetraccion = compra?.aplica_detraccion ? Number(compra?.monto_detraccion || 0) : 0
  const netoCxp = Number(Math.max(0, totalCompra - montoDetraccion).toFixed(2))
  const fechaEmision = String(compra?.fecha_emision || getFechaLimaIso()).slice(0, 10)

  const metodoPagoOptions = useMemo(
    () =>
      tiposMetodoPago.map((m) => ({
        value: String(m.id),
        label: m.nombre,
      })),
    [tiposMetodoPago]
  )

  const bancoOptions = useMemo(
    () =>
      (catalogos?.bancos || []).map((b) => ({
        value: b.id,
        label: `${b.banco} (${b.tipo_moneda || 'PEN'})`,
        sublabel: b.numero_cuenta,
      })),
    [catalogos?.bancos]
  )

  const almacenOptions = useMemo(
    () =>
      (catalogos?.almacenes || []).map((a) => ({
        value: a.id,
        label: a.nombre,
      })),
    [catalogos?.almacenes]
  )

  const origenFondoOptions = useMemo(() => {
    const opts = [
      { value: 'BANCO', label: 'Banco / Transferencia / Depósito' },
      { value: 'CAJA_CHICA', label: 'Caja Chica' },
    ]
    if (canCajaTurno) {
      opts.push({ value: 'CAJA_TURNO', label: 'Caja Turno POS' })
    }
    opts.push({ value: 'OTRO', label: 'Otro / Fondo Gerencia' })
    return opts
  }, [canCajaTurno])

  const previewCredito = useMemo(() => {
    if (tipoPago !== '6' || netoCxp <= 0) return null
    return calcularCronogramaCredito({
      totalVisual: netoCxp,
      cantDiasCredito: Number(cantDias || 30),
      cantCuotas: Number(cantCuotas || 1),
      fechaEmision,
    })
  }, [tipoPago, netoCxp, cantDias, cantCuotas, fechaEmision])

  const handleProcesarPago = async () => {
    if (!compra) return
    if (tipoPago === '12' && netoCxp > 0 && origenFondo === 'BANCO') {
      if (!crearNuevoBanco && !bancoId) {
        toast.warning('Banco obligatorio (R85)', 'Seleccione una cuenta bancaria o cree una nueva.')
        return
      }
      if (crearNuevoBanco && (!nuevoBancoNombre.trim() || !nuevoBancoCuenta.trim())) {
        toast.warning('Nuevo banco incompleto', 'Ingrese banco y número de cuenta.')
        return
      }
      if (!numeroOperacion.trim()) {
        toast.warning('N° Operación obligatorio (R85)', 'Ingrese el número de operación / voucher.')
        return
      }
    }

    const payload = {
      tipo_pago: tipoPago,
      metodo_pago_id: metodoPagoId,
      origen_fondo: origenFondo,
      banco_id: crearNuevoBanco ? null : bancoId || null,
      nuevo_banco:
        crearNuevoBanco && nuevoBancoNombre.trim() && nuevoBancoCuenta.trim()
          ? {
            banco: nuevoBancoNombre.trim(),
            numero_cuenta: nuevoBancoCuenta.trim(),
            tipo_moneda: idMoneda,
          }
          : null,
      numero_operacion: numeroOperacion.trim() || null,
      cant_cuotas: Number(cantCuotas || 1),
      cant_dias: Number(cantDias || 30),
      observacion: observacion.trim() || null,
    }

    setIsSubmitting(true)
    const res = await comprasController.procesar(compra.id, payload)
    setIsSubmitting(false)

    if (res.success) {
      toast.success(
        'Compra procesada',
        `Comprobante ${compra.serie}-${compra.correlativo} procesado (${tipoPago === '6' ? 'Crédito' : 'Contado'}).`
      )
      onSuccess?.()
      setStep('confirmacion')
    } else {
      toast.error('Error al procesar compra', res.message)
    }
  }

  const handleIngresarAlmacen = async () => {
    if (!compra) return
    if (!almacenId) {
      toast.warning('Almacén requerido', 'Seleccione el almacén de destino para generar el ingreso.')
      return
    }

    setIsSubmitting(true)
    const res = await comprasController.generarRecepcion(compra.id, {
      id_almacen_destino: almacenId,
      modo_prorrateo: 'VALOR',
      observacion: `Ingreso automático tras procesar ${compra.serie}-${compra.correlativo}`,
    })
    setIsSubmitting(false)

    if (res.success) {
      toast.success(
        'Ingreso a almacén generado',
        `Se registró el movimiento de ingreso para ${compra.serie}-${compra.correlativo}.`
      )
      onSuccess?.()
      onClose?.()
      navigate('/movalmacen')
    } else {
      toast.error('Error al generar ingreso', res.message)
    }
  }

  if (!compra) return null

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant="modal"
      size="xl"
      title={
        step === 'pago'
          ? `Procesar Compra ${compra.serie}-${compra.correlativo}`
          : `Compra ${compra.serie}-${compra.correlativo} Procesada`
      }
      subtitle={
        step === 'pago'
          ? 'Configure la condición de pago y tesorería para aprobar y generar la Cuenta por Pagar'
          : 'Confirmación de registro y envío opcional a Movimiento de Almacén'
      }
      confirmText={
        step === 'pago'
          ? 'Confirmar y Procesar'
          : canRecepcionar
            ? 'Ingresar a Movimiento de Almacén'
            : 'Cerrar'
      }
      cancelText={step === 'pago' ? 'Cancelar' : 'Finalizar sin recepcionar'}
      onConfirm={
        step === 'pago'
          ? handleProcesarPago
          : canRecepcionar
            ? handleIngresarAlmacen
            : onClose
      }
      isProcessing={isSubmitting}
    >
      {step === 'pago' ? (
        <div className="space-y-5">
          {/* Resumen del comprobante */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs">
            <div className="col-span-2">
              <p className="text-[11px] text-slate-500 font-semibold">Proveedor</p>
              <p className="font-bold text-slate-900 dark:text-white truncate">
                {compra.proveedor_razon_social || '-'}
              </p>
              <p className="text-[11px] text-slate-500">{compra.proveedor_ruc || ''}</p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 font-semibold">Total Compra</p>
              <p className="font-black text-sm text-slate-900 dark:text-white">
                {idMoneda} {totalCompra.toFixed(2)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 font-semibold">Neto CxP</p>
              <p className="font-black text-sm text-[#01a59c]">
                {idMoneda} {netoCxp.toFixed(2)}
              </p>
              {montoDetraccion > 0 && (
                <p className="text-[10px] text-amber-600 font-bold">
                  Detr: -{montoDetraccion.toFixed(2)}
                </p>
              )}
            </div>
          </div>

          {/* Condición de pago */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SearchableSelect
              label="Condición de Pago *"
              options={[
                { value: '12', label: 'Contado (Liquidación Inmediata)' },
                { value: '6', label: 'Crédito (CxP en Cuotas)' },
              ]}
              value={tipoPago}
              onChange={(val) => setTipoPago(val || '12')}
              allowEmpty={false}
            />

            {tipoPago === '12' ? (
              <SearchableSelect
                label="Método de Pago"
                options={metodoPagoOptions}
                value={metodoPagoId}
                onChange={(val) => setMetodoPagoId(val || '1')}
                allowEmpty={false}
              />
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Cuotas
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={cantCuotas}
                    onChange={(e) => setCantCuotas(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Días Plazo
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={cantDias}
                    onChange={(e) => setCantDias(e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>
            )}
          </div>

          {tipoPago === '12' && netoCxp > 0 && (
            <div className="space-y-3 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-800/30">
              <SearchableSelect
                label="Origen del Egreso (Tesorería R85) *"
                options={origenFondoOptions}
                value={origenFondo}
                onChange={(val) => setOrigenFondo(val || 'BANCO')}
                allowEmpty={false}
              />

              {origenFondo === 'BANCO' && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Cuenta Bancaria *
                    </span>
                    <button
                      type="button"
                      onClick={() => setCrearNuevoBanco((v) => !v)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#01a59c] hover:underline cursor-pointer"
                    >
                      <BuildingLibraryIcon className="h-3.5 w-3.5" />
                      {crearNuevoBanco ? 'Usar existente' : 'Crear banco nuevo'}
                    </button>
                  </div>
                  {!crearNuevoBanco ? (
                    <SearchableSelect
                      options={bancoOptions}
                      value={bancoId}
                      onChange={(val) => setBancoId(val || '')}
                      allowEmpty={false}
                      placeholder="Seleccionar cuenta bancaria..."
                    />
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="Banco (ej. BCP)"
                        value={nuevoBancoNombre}
                        onChange={(e) => setNuevoBancoNombre(e.target.value)}
                        className={inputCls}
                      />
                      <input
                        type="text"
                        placeholder="Número de cuenta"
                        value={nuevoBancoCuenta}
                        onChange={(e) => setNuevoBancoCuenta(e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      N° Operación / Voucher *
                    </label>
                    <input
                      type="text"
                      value={numeroOperacion}
                      onChange={(e) => setNumeroOperacion(e.target.value)}
                      className={inputCls}
                      placeholder="Ej: OP-994821"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {tipoPago === '6' && previewCredito?.valid && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-500 space-y-1.5">
              <div className="font-bold text-slate-700 dark:text-slate-300">
                Cronograma CxP ({previewCredito.cuotas.length} cuota(s), vence {previewCredito.fecha_vencimiento}):
              </div>
              <div className="flex flex-wrap gap-2">
                {previewCredito.cuotas.slice(0, 6).map((q) => (
                  <span key={q.numero_cuota} className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                    #{q.numero_cuota}: {q.fecha_programada} ({idMoneda} {q.monto.toFixed(2)})
                  </span>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
              Observación de procesamiento
            </label>
            <input
              type="text"
              value={observacion}
              onChange={(e) => setObservacion(e.target.value)}
              className={inputCls}
              placeholder="Nota opcional del pago o aprobación..."
            />
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-start gap-3 p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
            <CheckCircleIcon className="h-6 w-6 text-emerald-600 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <p className="font-black text-emerald-900 dark:text-emerald-200 text-sm">
                ¡Compra procesada correctamente!
              </p>
              <p className="text-emerald-700 dark:text-emerald-300">
                El comprobante <span className="font-bold">{compra.serie}-{compra.correlativo}</span> pasó a estado <span className="font-bold">ACEPTADO</span> y su obligación quedó registrada en Cuentas por Pagar ({tipoPago === '6' ? 'Crédito' : 'Contado'}).
              </p>
            </div>
          </div>

          <Can I="recepcionar" a="listcompras">
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
                <TruckIcon className="h-4 w-4 text-[#01a59c]" />
                <span>¿Desea ingresar los productos a Movimiento de Almacén ahora?</span>
              </div>
              <SearchableSelect
                label="Almacén de Destino *"
                options={almacenOptions}
                value={almacenId}
                onChange={(val) => setAlmacenId(val || '')}
                allowEmpty={false}
                placeholder="Seleccione un almacén..."
              />
            </div>
          </Can>
        </div>
      )}
    </Modal>
  )
}
