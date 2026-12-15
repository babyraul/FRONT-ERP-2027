import { useState, useEffect, useMemo, useRef } from 'react'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import { getTodayStr } from '../../../components/ui/DateRangeFilter.jsx'
import { cajaChicaController, createIdempotencyKey } from '../controllers/cajaChicaController.js'
import tablasFijasService from '../../../utils/tablasFijas.js'
import { toast } from '../../../utils/toast.js'

const TIPOS_INGRESO = [
  { value: 'INGRESO', label: 'INGRESO (Entrada Directa / Extraordinaria)' },
  { value: 'REEMBOLSO', label: 'REEMBOLSO (Reposición de Fondo Fijo)' },
  { value: 'DEVOLUCION', label: 'DEVOLUCION (Vuelto / Reintegro)' }
]

const ORIGENES_REPOSICION = [
  { value: 'CAJA_TURNO', label: 'CAJA_TURNO (Caja POS abierta)' },
  { value: 'BANCO', label: 'BANCO (Transferencia / Depósito)' },
  { value: 'EXTERNO', label: 'EXTERNO (Gerencia / Efectivo externo)' }
]

const AREAS_DESTINO = [
  { value: 'Tienda', label: 'Tienda' },
  { value: 'Almacén', label: 'Almacén' },
  { value: 'Delivery', label: 'Delivery' },
  { value: 'Administración', label: 'Administración' },
  { value: 'Operaciones', label: 'Operaciones' },
  { value: 'Otros', label: 'Otros' }
]

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 bg-slate-50/60 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 text-sm'
const LABEL_CLASS = 'block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1'

export default function IngresoModal({
  isOpen,
  onClose,
  sesion,
  caja = null,
  saldosPorMetodo = null,
  puedeVerTotales = true,
  onSuccess,
  variant = 'inline'
}) {
  const [metodos, setMetodos] = useState([])
  const [bancos, setBancos] = useState([])
  const [categorias, setCategorias] = useState([])

  const [tipoIngreso, setTipoIngreso] = useState('INGRESO')
  const [origenReposicion, setOrigenReposicion] = useState('EXTERNO')
  const [total, setTotal] = useState('')
  const [fechaComprobante, setFechaComprobante] = useState(getTodayStr)
  const [categoriaId, setCategoriaId] = useState('')
  const [areaDestino, setAreaDestino] = useState('')
  const [concepto, setConcepto] = useState('')
  const [metodoPagoId, setMetodoPagoId] = useState('01')
  const [bancoId, setBancoId] = useState('')
  const [numeroOperacion, setNumeroOperacion] = useState('')
  const [fotoComprobante, setFotoComprobante] = useState('')
  const [archivoPdf, setArchivoPdf] = useState('')
  const [archivoNombre, setArchivoNombre] = useState('')
  const [observacion, setObservacion] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const idempotencyKeyRef = useRef(createIdempotencyKey())

  const saldoActualSesion = useMemo(() => {
    if (!sesion) return 0
    if (sesion.monto_sistema !== null && sesion.monto_sistema !== undefined) {
      return Number(sesion.monto_sistema)
    }
    return (
      Number(sesion.monto_inicial || 0) +
      Number(sesion.monto_reembolsado || 0) +
      Number(sesion.monto_otros_ingresos || 0) -
      Number(sesion.monto_gastado || 0)
    )
  }, [sesion])

  const fondoFijo = Number(caja?.monto_fondo_fijo ?? sesion?.monto_fondo_fijo ?? 0)
  const sugeridoReembolso = fondoFijo > saldoActualSesion ? (fondoFijo - saldoActualSesion).toFixed(2) : ''

  useEffect(() => {
    if (!isOpen) return
    idempotencyKeyRef.current = createIdempotencyKey()
    setTipoIngreso('INGRESO')
    setOrigenReposicion('EXTERNO')
    setTotal('')
    setFechaComprobante(getTodayStr())
    setCategoriaId('')
    setAreaDestino('')
    setConcepto('')
    setMetodoPagoId('01')
    setBancoId('')
    setNumeroOperacion('')
    setFotoComprobante('')
    setArchivoPdf('')
    setArchivoNombre('')
    setObservacion('')

    tablasFijasService.getTiposMetodoPago().then((res) => {
      if (res.success && Array.isArray(res.data)) {
        const liquidos = res.data.filter(
          (m) => String(m.id) !== '4' && String(m.nombre || '').toUpperCase() !== 'CREDITO'
        )
        setMetodos(liquidos)
        const ef = liquidos.find(
          (m) => String(m.id) === '1' || String(m.id) === '01' || String(m.nombre || '').toUpperCase().includes('EFECTIVO')
        )
        if (ef) setMetodoPagoId(String(ef.id))
      }
    })
    cajaChicaController.listarBancos().then((res) => {
      if (res.success) setBancos(res.data || [])
    })
    cajaChicaController.listarCategorias({ solo_activas: true }).then((res) => {
      if (res.success) setCategorias(res.data || [])
    })
  }, [isOpen])

  const metodoOptions = useMemo(
    () => metodos.map((m) => ({ value: String(m.id), label: m.nombre })),
    [metodos]
  )
  const monedaCaja = String(caja?.moneda_id || 'PEN').toUpperCase()
  const bancoOptions = useMemo(
    () =>
      bancos
        .filter((b) => !b.tipo_moneda || String(b.tipo_moneda).toUpperCase() === monedaCaja)
        .map((b) => ({ value: b.id, label: b.banco, sublabel: `${b.numero_cuenta} (${b.tipo_moneda})` })),
    [bancos, monedaCaja]
  )
  const categoriaOptions = useMemo(
    () => categorias.map((c) => ({ value: c.id, label: c.nombre })),
    [categorias]
  )

  if (!sesion) return null

  const totalNum = Number(total || 0)
  const simboloMoneda = monedaCaja === 'USD' ? 'US$' : 'S/'
  const saldosLista = Array.isArray(saldosPorMetodo) ? saldosPorMetodo : caja?.saldos_por_metodo || []
  const metodoEfectivoFinal =
    tipoIngreso === 'REEMBOLSO' && origenReposicion === 'CAJA_TURNO'
      ? '1'
      : ['1', '01'].includes(String(metodoPagoId || '1'))
        ? '1'
        : String(metodoPagoId || '1')
  const esEfectivo = metodoEfectivoFinal === '1'
  const saldoMetodoRow = saldosLista.find((s) => String(s.metodo_pago_id) === metodoEfectivoFinal)
  const subSaldoActual = saldoMetodoRow ? Number(saldoMetodoRow.saldo_actual || 0) : 0
  const requiereBanco = tipoIngreso === 'REEMBOLSO' && (origenReposicion === 'BANCO' || !esEfectivo)
  const requiereOperacion = !esEfectivo || requiereBanco
  const saldoProyectado = saldoActualSesion + (Number.isFinite(totalNum) && totalNum > 0 ? totalNum : 0)
  const superaFondoFijo =
    (tipoIngreso === 'INGRESO' || tipoIngreso === 'DEVOLUCION') &&
    fondoFijo > 0 &&
    totalNum > 0 &&
    saldoProyectado > fondoFijo

  const handleChangeTipoIngreso = (nuevoTipo) => {
    const tipo = nuevoTipo || 'INGRESO'
    setTipoIngreso(tipo)
    if (tipo === 'REEMBOLSO') {
      if (!total && sugeridoReembolso) setTotal(sugeridoReembolso)
      if (!concepto.trim() && sugeridoReembolso) setConcepto('Reposición de fondo fijo')
    } else if (concepto.trim() === 'Reposición de fondo fijo') {
      setConcepto('')
      setTotal('')
    }
  }

  const handleFileAdjunto = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Archivo muy pesado', 'El sustento adjunto no debe superar los 2 MB.')
      e.target.value = ''
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = String(reader.result || '')
      if (file.type === 'application/pdf') {
        setArchivoPdf(dataUrl)
        setFotoComprobante('')
      } else {
        setFotoComprobante(dataUrl)
        setArchivoPdf('')
      }
      setArchivoNombre(file.name)
    }
    reader.readAsDataURL(file)
  }

  const handleConfirm = async () => {
    if (!Number.isFinite(totalNum) || totalNum <= 0) {
      toast.error('Monto inválido', `El importe debe ser mayor a ${simboloMoneda} 0.00.`)
      return
    }
    if (!concepto.trim()) {
      toast.error('Concepto obligatorio', 'Ingrese el motivo o concepto del ingreso.')
      return
    }
    if (requiereBanco && (!bancoId || !numeroOperacion.trim())) {
      toast.error('Datos bancarios requeridos', 'Seleccione cuenta bancaria e ingrese N° de operación.')
      return
    }
    if (requiereOperacion && !numeroOperacion.trim()) {
      toast.error('N° operación requerido', 'Ingrese el N° de operación / referencia del medio digital o bancario.')
      return
    }

    setIsSubmitting(true)
    const res = await cajaChicaController.registrarIngreso(sesion.id, {
      tipo_movimiento: tipoIngreso,
      origen_reposicion: tipoIngreso === 'REEMBOLSO' ? origenReposicion : 'EXTERNO',
      total: totalNum,
      fecha_comprobante: fechaComprobante || getTodayStr(),
      categoria_id: categoriaId || null,
      area_destino: areaDestino || null,
      concepto: concepto.trim(),
      metodo_pago_id: metodoEfectivoFinal,
      banco_id: requiereOperacion ? bancoId || null : null,
      numero_operacion: requiereOperacion ? numeroOperacion.trim() || null : null,
      foto_comprobante: fotoComprobante || null,
      archivo_pdf: archivoPdf || null,
      observacion: observacion.trim() || null
    }, idempotencyKeyRef.current)
    setIsSubmitting(false)

    if (res.success) {
      idempotencyKeyRef.current = createIdempotencyKey()
      toast.success(
        tipoIngreso === 'REEMBOLSO' ? 'Reposición registrada' : 'Ingreso registrado',
        `Movimiento (${tipoIngreso}) por ${simboloMoneda} ${totalNum.toFixed(2)} guardado.`
      )
      if (res.data?.excede_fondo_fijo) {
        toast.info(
          'Saldo sobre fondo fijo',
          'El saldo supera el monto de fondo fijo. Si será permanente, actualiza el fondo fijo en Manager.'
        )
      }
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
      title="Registrar Ingreso a Caja Chica"
      confirmText="Registrar Ingreso"
      onConfirm={handleConfirm}
      isProcessing={isSubmitting}
    >
      <div className="space-y-3 text-xs">
        {superaFondoFijo && (
          <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 text-amber-800 dark:text-amber-200 font-semibold">
            Con este ingreso el saldo proyectado ({simboloMoneda} {saldoProyectado.toFixed(2)}) superará el fondo fijo ({simboloMoneda} {fondoFijo.toFixed(2)}). Si el nuevo nivel será permanente, recuerda ajustar el fondo fijo en Manager.
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <SearchableSelect
            label="Tipo de Ingreso *"
            options={TIPOS_INGRESO}
            value={tipoIngreso}
            onChange={handleChangeTipoIngreso}
            allowEmpty={false}
          />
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
          <div>
            <label className={LABEL_CLASS}>Fecha</label>
            <input
              type="date"
              value={fechaComprobante}
              onChange={(e) => setFechaComprobante(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <SearchableSelect
            label="Categoría Operativa (opcional)"
            options={categoriaOptions}
            value={categoriaId}
            onChange={setCategoriaId}
            placeholder="Seleccionar categoría..."
            emptyOptionLabel="-- Sin categoría --"
          />
          <SearchableSelect
            label="Área / Destino (opcional)"
            options={AREAS_DESTINO}
            value={areaDestino}
            onChange={setAreaDestino}
            placeholder="Tienda, Almacén, Delivery..."
            emptyOptionLabel="-- General --"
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
              label={
                puedeVerTotales && saldosLista.length > 0
                  ? `Método de Pago (Saldo: ${simboloMoneda} ${subSaldoActual.toFixed(2)})`
                  : 'Método de Pago'
              }
              options={metodoOptions}
              value={metodoPagoId}
              onChange={(v) => setMetodoPagoId(v || '1')}
              allowEmpty={false}
            />
          )}
        </div>

        {tipoIngreso === 'REEMBOLSO' && origenReposicion !== 'CAJA_TURNO' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SearchableSelect
              label={
                puedeVerTotales && saldosLista.length > 0
                  ? `Método de Pago (Saldo: ${simboloMoneda} ${subSaldoActual.toFixed(2)})`
                  : 'Método de Pago'
              }
              options={metodoOptions}
              value={metodoPagoId}
              onChange={(v) => setMetodoPagoId(v || '1')}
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
            placeholder={
              tipoIngreso === 'INGRESO'
                ? 'Ej. Ingreso extraordinario o fondo adicional'
                : tipoIngreso === 'DEVOLUCION'
                  ? 'Ej. Reintegro de gasto o vuelto'
                  : 'Ej. Reposición de fondo fijo'
            }
            className={INPUT_CLASS}
          />
        </div>

        {requiereOperacion && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <SearchableSelect
              label={`Cuenta Bancaria ${requiereBanco ? '*' : '(opcional)'}`}
              options={bancoOptions}
              value={bancoId}
              onChange={setBancoId}
              placeholder="Seleccione banco..."
              emptyOptionLabel="-- Sin banco --"
              allowEmpty={!requiereBanco}
            />
            <div>
              <label className={LABEL_CLASS}>N° Operación / Referencia *</label>
              <input
                type="text"
                value={numeroOperacion}
                onChange={(e) => setNumeroOperacion(e.target.value)}
                placeholder="Ej. OP-12345 / YAPE-9988"
                className={INPUT_CLASS}
              />
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
          <span className="text-slate-600 dark:text-slate-300">
            Sustento Digital opcional (Foto / PDF):{' '}
            <strong className="text-[#01a59c]">{archivoNombre || 'Ninguno'}</strong>
          </span>
          <label className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-bold hover:bg-slate-100 cursor-pointer">
            Adjuntar Imagen / PDF
            <input type="file" accept="image/*,.pdf" onChange={handleFileAdjunto} className="hidden" />
          </label>
        </div>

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
