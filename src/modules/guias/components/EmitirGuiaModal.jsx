import { useState, useEffect, useMemo } from 'react'
import { PlusIcon, TrashIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import { getTodayStr } from '../../../components/ui/dateRangeUtils.js'
import { guiasController } from '../controllers/guiasController.js'
import { toast } from '../../../utils/toast.js'

export default function EmitirGuiaModal({ isOpen, onClose, catalogos, onCatalogosReload, onSuccess }) {
  const [submitting, setSubmitting] = useState(false)

  // Cabecera GRE
  const [tipoComprobanteId, setTipoComprobanteId] = useState('09')
  const [cajaSerieId, setCajaSerieId] = useState('')
  const [serieManual, setSerieManual] = useState('T001')
  const [correlativoManual, setCorrelativoManual] = useState('1')
  const [ventaId, setVentaId] = useState('')
  const [almacenOrigenId, setAlmacenOrigenId] = useState('')
  const [clienteId, setClienteId] = useState('')
  const [motivoTrasladoId, setMotivoTrasladoId] = useState('01')
  const [descripcionTraslado, setDescripcionTraslado] = useState('')
  const [fechaEmision, setFechaEmision] = useState(getTodayStr)
  const [fechaTraslado, setFechaTraslado] = useState(getTodayStr)
  const [peso, setPeso] = useState('1')
  const [numBultos, setNumBultos] = useState('1')
  const [observacion, setObservacion] = useState('')

  // Partida y Llegada
  const [ubigeoPartida, setUbigeoPartida] = useState('')
  const [ubigeoPartidaQuery, setUbigeoPartidaQuery] = useState('')
  const [direccionPartida, setDireccionPartida] = useState('')
  const [ubigeoLlegada, setUbigeoLlegada] = useState('')
  const [ubigeoLlegadaQuery, setUbigeoLlegadaQuery] = useState('')
  const [direccionLlegada, setDireccionLlegada] = useState('')
  const [ubigeoResults, setUbigeoResults] = useState([])
  const [ubigeoTarget, setUbigeoTarget] = useState(null)

  // Transporte
  const [modalidadTransporte, setModalidadTransporte] = useState('02') // 02=Privado, 01=Público
  const [conductorId, setConductorId] = useState('')
  const [vehiculoId, setVehiculoId] = useState('')
  const [transportistaId, setTransportistaId] = useState('')
  const [transportistaMtc, setTransportistaMtc] = useState('')

  // Altas rápidas de transporte
  const [showNewConductor, setShowNewConductor] = useState(false)
  const [newCond, setNewCond] = useState({ numero_documento: '', nombres: '', licencia_conducir: '', tipo_licencia: 'A-I' })
  const [showNewVehiculo, setShowNewVehiculo] = useState(false)
  const [newVeh, setNewVeh] = useState({ placa: '', descripcion: '', tipo_vehiculo: 'CAMION' })
  const [showNewTransp, setShowNewTransp] = useState(false)
  const [newTransp, setNewTransp] = useState({ ruc: '', razon_social: '', registro_mtc: '' })

  // Ítems
  const [items, setItems] = useState([])
  const [draftProdId, setDraftProdId] = useState('')
  const [draftPresId, setDraftPresId] = useState('')
  const [draftLoteId, setDraftLoteId] = useState('')
  const [draftCantidad, setDraftCantidad] = useState('1')
  const [draftPeso, setDraftPeso] = useState('0')

  const seriesDisponibles = useMemo(
    () => (catalogos?.series || []).filter((s) => s.tipo_comprobante_id === tipoComprobanteId),
    [catalogos?.series, tipoComprobanteId]
  )

  useEffect(() => {
    if (!isOpen) return
    const hoy = getTodayStr()
    setTipoComprobanteId('09')
    setVentaId('')
    setClienteId('')
    setMotivoTrasladoId('01')
    setDescripcionTraslado('')
    setFechaEmision(hoy)
    setFechaTraslado(hoy)
    setPeso('1')
    setNumBultos('1')
    setObservacion('')
    setModalidadTransporte('02')
    setConductorId('')
    setVehiculoId('')
    setTransportistaId('')
    setTransportistaMtc('')
    setItems([])
    setDraftProdId('')
    setDraftPresId('')
    setDraftLoteId('')
    setDraftCantidad('1')
    setDraftPeso('0')
    setShowNewConductor(false)
    setShowNewVehiculo(false)
    setShowNewTransp(false)
    setUbigeoResults([])
    setUbigeoTarget(null)

    const almacenes = catalogos?.almacenes || []
    const almPrincipal = almacenes.find((a) => a.es_principal) || almacenes[0]
    setAlmacenOrigenId(almPrincipal?.id || '')

    const suc = catalogos?.sucursal
    setUbigeoPartida(suc?.ubigeo || '')
    setUbigeoPartidaQuery(suc?.ubigeo_desc || suc?.ubigeo || '')
    setDireccionPartida(almPrincipal?.direccion || suc?.direccion || '')
    setUbigeoLlegada('')
    setUbigeoLlegadaQuery('')
    setDireccionLlegada('')
  }, [isOpen, catalogos])

  useEffect(() => {
    if (seriesDisponibles.length > 0) {
      setCajaSerieId(seriesDisponibles[0].id)
    } else {
      setCajaSerieId('')
      setSerieManual(tipoComprobanteId === '31' ? 'V001' : 'T001')
    }
  }, [seriesDisponibles, tipoComprobanteId])

  const handleSelectVenta = async (selectedVentaId) => {
    setVentaId(selectedVentaId)
    if (!selectedVentaId) return

    const res = await guiasController.obtenerVentaParaGuia(selectedVentaId)
    if (!res.success || !res.data) {
      toast.error('Error al cargar venta', res.message)
      return
    }
    const v = res.data
    if (v.cliente_id) {
      setClienteId(v.cliente_id)
      if (v.cliente_direccion) setDireccionLlegada(v.cliente_direccion)
    }
    if (Array.isArray(v.items) && v.items.length > 0) {
      setItems(
        v.items.map((it) => ({
          producto_id: it.producto_id,
          producto_nombre: it.producto_nombre,
          maneja_lotes: Boolean(it.maneja_lotes),
          presentacion_id: it.presentacion_id || null,
          presentacion_nombre: it.presentacion_nombre || 'PRINCIPAL',
          lote_id: it.lote_id || null,
          codigo_lote: it.codigo_lote || null,
          cantidad: Number(it.cantidad || 1),
          peso_total: 0,
        }))
      )
      toast.success('Venta hidratada', `Se cargaron ${v.items.length} ítem(s) de ${v.serie}-${v.correlativo}.`)
    }
  }

  const handleSelectCliente = (cid) => {
    setClienteId(cid)
    const cli = (catalogos?.clientes || []).find((c) => c.id === cid)
    if (cli?.direccion_1 && !direccionLlegada) {
      setDireccionLlegada(cli.direccion_1)
    }
  }

  const handleSearchUbigeo = async (q, target) => {
    if (target === 'partida') {
      setUbigeoPartidaQuery(q)
      setUbigeoPartida('')
    } else {
      setUbigeoLlegadaQuery(q)
      setUbigeoLlegada('')
    }
    if (q.trim().length < 2) {
      setUbigeoResults([])
      setUbigeoTarget(null)
      return
    }
    setUbigeoTarget(target)
    const res = await guiasController.buscarUbigeo(q.trim())
    if (res.success) setUbigeoResults(res.data || [])
  }

  const handlePickUbigeo = (u) => {
    const desc = `${u.codigo} · ${u.departamento} - ${u.provincia} - ${u.distrito}`
    if (ubigeoTarget === 'partida') {
      setUbigeoPartida(u.codigo)
      setUbigeoPartidaQuery(desc)
    } else {
      setUbigeoLlegada(u.codigo)
      setUbigeoLlegadaQuery(desc)
    }
    setUbigeoResults([])
    setUbigeoTarget(null)
  }

  const productoSeleccionado = useMemo(
    () => (catalogos?.productos || []).find((p) => p.id === draftProdId) || null,
    [catalogos?.productos, draftProdId]
  )

  const lotesDisponibles = useMemo(() => {
    if (!draftProdId) return []
    return (catalogos?.lotes || []).filter(
      (l) => l.producto_id === draftProdId && (!almacenOrigenId || l.almacen_id === almacenOrigenId)
    )
  }, [catalogos?.lotes, draftProdId, almacenOrigenId])

  useEffect(() => {
    if (productoSeleccionado?.presentaciones?.length) {
      setDraftPresId(productoSeleccionado.presentaciones[0].id)
    } else {
      setDraftPresId('')
    }
    setDraftLoteId('')
  }, [productoSeleccionado])

  const handleAddItem = () => {
    if (!productoSeleccionado) {
      toast.warning('Seleccione producto', 'Elija un producto para agregar al detalle.')
      return
    }
    const cant = Number(draftCantidad)
    if (!Number.isFinite(cant) || cant <= 0) {
      toast.warning('Cantidad inválida', 'La cantidad debe ser mayor a 0.')
      return
    }
    if (productoSeleccionado.maneja_lotes && !draftLoteId) {
      toast.warning('Lote obligatorio', `El producto "${productoSeleccionado.nombre}" maneja lotes (R184).`)
      return
    }
    const pres = (productoSeleccionado.presentaciones || []).find((pr) => pr.id === draftPresId)
    const lote = lotesDisponibles.find((l) => l.id === draftLoteId)
    const pTotal = Number(draftPeso || 0)

    setItems((prev) => [
      ...prev,
      {
        producto_id: productoSeleccionado.id,
        producto_nombre: productoSeleccionado.nombre,
        maneja_lotes: Boolean(productoSeleccionado.maneja_lotes),
        presentacion_id: pres?.id || null,
        presentacion_nombre: pres?.nombre || 'PRINCIPAL',
        lote_id: lote?.id || null,
        codigo_lote: lote?.codigo_lote || null,
        cantidad: cant,
        peso_total: Number.isFinite(pTotal) && pTotal >= 0 ? pTotal : 0,
      },
    ])
    setDraftProdId('')
    setDraftPresId('')
    setDraftLoteId('')
    setDraftCantidad('1')
    setDraftPeso('0')
  }

  const handleConsultarDniConductor = async () => {
    if (newCond.numero_documento.trim().length !== 8) {
      toast.warning('DNI inválido', 'Ingrese un DNI de 8 dígitos.')
      return
    }
    const res = await guiasController.consultarDocumento('DNI', newCond.numero_documento.trim())
    if (res.success && res.data) {
      const nombre = res.data.nombre_completo || res.data.nombre || res.data.nombres || ''
      if (nombre) {
        setNewCond((prev) => ({ ...prev, nombres: nombre.toUpperCase() }))
        toast.success('DNI encontrado', nombre.toUpperCase())
      }
    } else {
      toast.warning('Sin resultado', res.message)
    }
  }

  const handleCrearConductor = async () => {
    const res = await guiasController.crearConductor(newCond)
    if (res.success && res.data) {
      toast.success('Conductor registrado', res.data.nombres)
      setConductorId(res.data.id)
      setShowNewConductor(false)
      setNewCond({ numero_documento: '', nombres: '', licencia_conducir: '', tipo_licencia: 'A-I' })
      onCatalogosReload?.()
    } else {
      toast.error('Error al registrar conductor', res.message)
    }
  }

  const handleCrearVehiculo = async () => {
    const res = await guiasController.crearVehiculo(newVeh)
    if (res.success && res.data) {
      toast.success('Vehículo registrado', res.data.placa)
      setVehiculoId(res.data.id)
      setShowNewVehiculo(false)
      setNewVeh({ placa: '', descripcion: '', tipo_vehiculo: 'CAMION' })
      onCatalogosReload?.()
    } else {
      toast.error('Error al registrar vehículo', res.message)
    }
  }

  const handleConsultarRucTransp = async () => {
    if (newTransp.ruc.trim().length !== 11) {
      toast.warning('RUC inválido', 'Ingrese un RUC de 11 dígitos.')
      return
    }
    const res = await guiasController.consultarDocumento('RUC', newTransp.ruc.trim())
    if (res.success && res.data) {
      const razon = res.data.nombre_o_razon_social || res.data.razon_social || res.data.nombre || ''
      if (razon) {
        setNewTransp((prev) => ({ ...prev, razon_social: razon.toUpperCase() }))
        toast.success('RUC encontrado', razon.toUpperCase())
      }
    } else {
      toast.warning('Sin resultado', res.message)
    }
  }

  const handleCrearTransportista = async () => {
    const res = await guiasController.crearTransportista(newTransp)
    if (res.success && res.data) {
      toast.success('Transportista registrado', res.data.razon_social)
      setTransportistaId(res.data.id)
      if (res.data.registro_mtc) setTransportistaMtc(res.data.registro_mtc)
      setShowNewTransp(false)
      setNewTransp({ ruc: '', razon_social: '', registro_mtc: '' })
      onCatalogosReload?.()
    } else {
      toast.error('Error al registrar transportista', res.message)
    }
  }

  const handleSubmit = async () => {
    if (!almacenOrigenId || !clienteId) {
      toast.warning('Campos obligatorios', 'Seleccione almacén de origen y cliente destinatario (R181).')
      return
    }
    if (!/^\d{6}$/.test(ubigeoPartida) || !/^\d{6}$/.test(ubigeoLlegada)) {
      toast.warning('Ubigeo requerido', 'Seleccione un ubigeo INEI válido de 6 dígitos para partida y llegada (R184).')
      return
    }
    if (!direccionPartida.trim() || !direccionLlegada.trim()) {
      toast.warning('Direcciones requeridas', 'Complete las direcciones de partida y llegada (R184).')
      return
    }
    if (fechaTraslado < fechaEmision) {
      toast.warning('Fecha inválida', 'La fecha de traslado no puede ser anterior a la fecha de emisión (R184).')
      return
    }
    if (modalidadTransporte === '02' && (!conductorId || !vehiculoId)) {
      toast.warning('Transporte Privado', 'Seleccione conductor y vehículo (R183).')
      return
    }
    if (modalidadTransporte === '01' && !transportistaId) {
      toast.warning('Transporte Público', 'Seleccione la empresa transportista (R183).')
      return
    }
    if (items.length === 0) {
      toast.warning('Detalle vacío', 'Agregue al menos un bien a trasladar (R184).')
      return
    }

    const payload = {
      tipo_comprobante_id: tipoComprobanteId,
      caja_serie_id: cajaSerieId || undefined,
      serie: !cajaSerieId ? serieManual : undefined,
      correlativo: !cajaSerieId ? Number(correlativoManual) : undefined,
      venta_id: ventaId || undefined,
      almacen_origen_id: almacenOrigenId,
      cliente_id: clienteId,
      motivo_traslado_id: motivoTrasladoId,
      descripcion_traslado: descripcionTraslado || undefined,
      fecha_emision: fechaEmision,
      fecha_traslado: fechaTraslado,
      peso: Number(peso),
      num_bultos: Number(numBultos),
      ubigeo_partida: ubigeoPartida,
      direccion_partida: direccionPartida.trim(),
      ubigeo_llegada: ubigeoLlegada,
      direccion_llegada: direccionLlegada.trim(),
      modalidad_transporte: modalidadTransporte,
      conductor_id: modalidadTransporte === '02' ? conductorId : undefined,
      vehiculo_id: modalidadTransporte === '02' ? vehiculoId : undefined,
      transportista_id: modalidadTransporte === '01' ? transportistaId : undefined,
      transportista_mtc: modalidadTransporte === '01' ? transportistaMtc || undefined : undefined,
      observacion: observacion.trim() || undefined,
      items: items.map((it) => ({
        producto_id: it.producto_id,
        presentacion_id: it.presentacion_id || undefined,
        lote_id: it.lote_id || undefined,
        cantidad: Number(it.cantidad),
        peso_total: Number(it.peso_total || 0),
      })),
    }

    setSubmitting(true)
    const res = await guiasController.emitir(payload)
    setSubmitting(false)

    if (res.success && res.data) {
      toast.success(
        'Guía emitida',
        `Comprobante ${res.data.serie}-${String(res.data.correlativo).padStart(6, '0')} registrado.`
      )
      onSuccess?.()
      onClose?.()
    } else {
      toast.error('No se pudo emitir la guía', res.message)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant="inline"
      size="6xl"
      title="Emitir Guía de Remisión Electrónica (GRE)"
      subtitle="Emisión Remitente (09) / Transportista (31) — Sin duplicar descuento de inventario (R181–R188)"
      onConfirm={handleSubmit}
      confirmText="Emitir Guía de Remisión"
      isProcessing={submitting}
    >
      <div className="space-y-5">
        {/* 1. Cabecera y Serie */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
          <div>
            <SearchableSelect
              label="Tipo de Guía *"
              allowEmpty={false}
              value={tipoComprobanteId}
              onChange={(v) => setTipoComprobanteId(v || '09')}
              options={[
                { value: '09', label: '09 - Remitente' },
                { value: '31', label: '31 - Transportista' }
              ]}
            />
          </div>

          {seriesDisponibles.length > 0 ? (
            <div>
              <SearchableSelect
                label="Serie de Caja *"
                allowEmpty={false}
                value={cajaSerieId}
                onChange={(v) => setCajaSerieId(v || '')}
                options={seriesDisponibles.map((s) => ({
                  value: s.id,
                  label: `${s.serie} (Sig: #${Number(s.correlativo || 0) + 1}) · ${s.nombre}`
                }))}
              />
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Serie *</label>
                <input value={serieManual} onChange={(e) => setSerieManual(e.target.value.toUpperCase())} className="input-field" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Correlativo *</label>
                <input
                  type="number"
                  min={1}
                  value={correlativoManual}
                  onChange={(e) => setCorrelativoManual(e.target.value)}
                  className="input-field"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Fecha Emisión *</label>
            <input type="date" value={fechaEmision} onChange={(e) => setFechaEmision(e.target.value)} className="input-field" />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Inicio Traslado *</label>
            <input type="date" value={fechaTraslado} onChange={(e) => setFechaTraslado(e.target.value)} className="input-field" />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Vincular Venta (Opcional - Hidrata cliente e ítems)</label>
            <SearchableSelect
              value={ventaId}
              onChange={handleSelectVenta}
              placeholder="Buscar venta reciente..."
              emptyOptionLabel="-- Sin venta vinculada (Traslado directo) --"
              options={(catalogos?.ventas_recientes || []).map((v) => ({
                value: v.id,
                label: `${v.serie}-${v.correlativo} · ${v.cliente_nombre || 'Sin cliente'} (${String(v.fecha_emision || '').slice(0, 10)})`,
              }))}
            />
          </div>

          <div>
            <SearchableSelect
              label="Almacén Origen *"
              emptyOptionLabel="-- Seleccione --"
              value={almacenOrigenId}
              onChange={(v) => setAlmacenOrigenId(v || '')}
              options={(catalogos?.almacenes || []).map((a) => ({
                value: a.id,
                label: a.nombre
              }))}
            />
          </div>

          <div>
            <SearchableSelect
              label="Motivo Traslado *"
              allowEmpty={false}
              value={motivoTrasladoId}
              onChange={(v) => setMotivoTrasladoId(v || '')}
              options={(catalogos?.motivos_traslado || []).map((m) => ({
                value: m.id,
                label: `${m.id} - ${m.descripcion}`
              }))}
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Destinatario / Cliente *</label>
            <SearchableSelect
              value={clienteId}
              onChange={handleSelectCliente}
              placeholder="Buscar cliente por nombre o documento..."
              allowEmpty={false}
              options={(catalogos?.clientes || []).map((c) => ({
                value: c.id,
                label: `${c.numero_documento} · ${c.nombre_razon_social}`,
              }))}
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Peso Bruto Total (kg) *</label>
            <input type="number" step="0.01" min="0.01" value={peso} onChange={(e) => setPeso(e.target.value)} className="input-field" />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">N° de Bultos *</label>
            <input type="number" min="1" step="1" value={numBultos} onChange={(e) => setNumBultos(e.target.value)} className="input-field" />
          </div>
        </div>

        {/* 2. Puntos de Partida y Llegada */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 space-y-3 relative">
            <div className="text-xs font-bold text-[#01a59c] uppercase">Punto de Partida</div>
            <div className="relative">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Ubigeo Partida (6 dígitos) *</label>
              <input
                type="text"
                value={ubigeoPartidaQuery}
                onChange={(e) => handleSearchUbigeo(e.target.value, 'partida')}
                placeholder="Buscar distrito, provincia o código..."
                className="input-field"
              />
              {ubigeoPartida && <span className="text-[10px]  text-emerald-600">Código seleccionado: {ubigeoPartida}</span>}
              {ubigeoTarget === 'partida' && ubigeoResults.length > 0 && (
                <div className="absolute z-30 left-0 right-0 mt-1 max-h-48 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg">
                  {ubigeoResults.map((u) => (
                    <button
                      key={u.codigo}
                      type="button"
                      onClick={() => handlePickUbigeo(u)}
                      className="w-full text-left px-3 py-2 text-xs hover:bg-teal-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <span className=" font-bold">{u.codigo}</span> · {u.departamento} - {u.provincia} - {u.distrito}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Dirección Exacta de Partida *</label>
              <input
                type="text"
                value={direccionPartida}
                onChange={(e) => setDireccionPartida(e.target.value)}
                placeholder="Av. / Jr. / Calle..."
                className="input-field"
              />
            </div>
          </div>

          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 space-y-3 relative">
            <div className="text-xs font-bold text-[#01a59c] uppercase">Punto de Llegada</div>
            <div className="relative">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Ubigeo Llegada (6 dígitos) *</label>
              <input
                type="text"
                value={ubigeoLlegadaQuery}
                onChange={(e) => handleSearchUbigeo(e.target.value, 'llegada')}
                placeholder="Buscar distrito, provincia o código..."
                className="input-field"
              />
              {ubigeoLlegada && <span className="text-[10px]  text-emerald-600">Código seleccionado: {ubigeoLlegada}</span>}
              {ubigeoTarget === 'llegada' && ubigeoResults.length > 0 && (
                <div className="absolute z-30 left-0 right-0 mt-1 max-h-48 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg">
                  {ubigeoResults.map((u) => (
                    <button
                      key={u.codigo}
                      type="button"
                      onClick={() => handlePickUbigeo(u)}
                      className="w-full text-left px-3 py-2 text-xs hover:bg-teal-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <span className=" font-bold">{u.codigo}</span> · {u.departamento} - {u.provincia} - {u.distrito}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Dirección Exacta de Llegada *</label>
              <input
                type="text"
                value={direccionLlegada}
                onChange={(e) => setDireccionLlegada(e.target.value)}
                placeholder="Av. / Jr. / Calle..."
                className="input-field"
              />
            </div>
          </div>
        </div>

        {/* 3. Modalidad de Transporte */}
        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-bold text-[#01a59c] uppercase">Datos del Transporte (R183)</span>
            <div className="flex gap-2">
              {[
                { id: '02', label: '02 - Transporte Privado' },
                { id: '01', label: '01 - Transporte Público' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setModalidadTransporte(m.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${modalidadTransporte === m.id
                      ? 'bg-[#01a59c] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {modalidadTransporte === '02' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Conductor *</label>
                  <button
                    type="button"
                    onClick={() => setShowNewConductor((v) => !v)}
                    className="text-[11px] font-bold text-[#01a59c] hover:underline cursor-pointer"
                  >
                    {showNewConductor ? 'Cerrar alta rápida' : '+ Nuevo Conductor'}
                  </button>
                </div>
                <SearchableSelect
                  value={conductorId}
                  onChange={setConductorId}
                  placeholder="Seleccionar conductor..."
                  options={(catalogos?.conductores || []).map((c) => ({
                    value: c.id,
                    label: `${c.numero_documento} · ${c.nombres} (Lic: ${c.licencia_conducir || '-'})`,
                  }))}
                />
                {showNewConductor && (
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-2">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="DNI / Doc *"
                        value={newCond.numero_documento}
                        onChange={(e) => setNewCond((p) => ({ ...p, numero_documento: e.target.value }))}
                        className="input-field"
                      />
                      <button
                        type="button"
                        onClick={handleConsultarDniConductor}
                        className="px-2.5 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-xs font-bold cursor-pointer"
                        title="Consultar DNI"
                      >
                        <MagnifyingGlassIcon className="h-4 w-4" />
                      </button>
                    </div>
                    <input
                      type="text"
                      placeholder="Nombres y apellidos *"
                      value={newCond.nombres}
                      onChange={(e) => setNewCond((p) => ({ ...p, nombres: e.target.value }))}
                      className="input-field"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="N° Licencia *"
                        value={newCond.licencia_conducir}
                        onChange={(e) => setNewCond((p) => ({ ...p, licencia_conducir: e.target.value }))}
                        className="input-field"
                      />
                      <button
                        type="button"
                        onClick={handleCrearConductor}
                        className="px-3 py-1.5 rounded-xl bg-[#01a59c] text-white text-xs font-bold cursor-pointer"
                      >
                        Guardar Conductor
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Vehículo / Placa *</label>
                  <button
                    type="button"
                    onClick={() => setShowNewVehiculo((v) => !v)}
                    className="text-[11px] font-bold text-[#01a59c] hover:underline cursor-pointer"
                  >
                    {showNewVehiculo ? 'Cerrar alta rápida' : '+ Nuevo Vehículo'}
                  </button>
                </div>
                <SearchableSelect
                  value={vehiculoId}
                  onChange={setVehiculoId}
                  placeholder="Seleccionar vehículo..."
                  options={(catalogos?.vehiculos || []).map((v) => ({
                    value: v.id,
                    label: `${v.placa}${v.descripcion ? ` · ${v.descripcion}` : ''}`,
                  }))}
                />
                {showNewVehiculo && (
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="Placa (ej. ABC123) *"
                        value={newVeh.placa}
                        onChange={(e) => setNewVeh((p) => ({ ...p, placa: e.target.value }))}
                        className="input-field"
                      />
                      <input
                        type="text"
                        placeholder="Descripción / Marca"
                        value={newVeh.descripcion}
                        onChange={(e) => setNewVeh((p) => ({ ...p, descripcion: e.target.value }))}
                        className="input-field"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleCrearVehiculo}
                      className="w-full px-3 py-1.5 rounded-xl bg-[#01a59c] text-white text-xs font-bold cursor-pointer"
                    >
                      Guardar Vehículo
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Empresa Transportista *</label>
                    <button
                      type="button"
                      onClick={() => setShowNewTransp((v) => !v)}
                      className="text-[11px] font-bold text-[#01a59c] hover:underline cursor-pointer"
                    >
                      {showNewTransp ? 'Cerrar alta rápida' : '+ Nuevo Transportista'}
                    </button>
                  </div>
                  <SearchableSelect
                    value={transportistaId}
                    onChange={(tid) => {
                      setTransportistaId(tid)
                      const tr = (catalogos?.transportistas || []).find((x) => x.id === tid)
                      if (tr?.registro_mtc) setTransportistaMtc(tr.registro_mtc)
                    }}
                    placeholder="Seleccionar transportista..."
                    options={(catalogos?.transportistas || []).map((t) => ({
                      value: t.id,
                      label: `${t.ruc} · ${t.razon_social}`,
                    }))}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Registro MTC (Opcional)</label>
                  <input
                    type="text"
                    value={transportistaMtc}
                    onChange={(e) => setTransportistaMtc(e.target.value)}
                    placeholder="Ej: 1512345CNG"
                    className="input-field"
                  />
                </div>
              </div>

              {showNewTransp && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 grid grid-cols-1 md:grid-cols-4 gap-2 items-end">
                  <div className="flex gap-1">
                    <input
                      type="text"
                      maxLength={11}
                      placeholder="RUC 11 dígitos *"
                      value={newTransp.ruc}
                      onChange={(e) => setNewTransp((p) => ({ ...p, ruc: e.target.value }))}
                      className="input-field"
                    />
                    <button
                      type="button"
                      onClick={handleConsultarRucTransp}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-xs font-bold cursor-pointer"
                      title="Consultar RUC"
                    >
                      <MagnifyingGlassIcon className="h-4 w-4" />
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="Razón Social *"
                    value={newTransp.razon_social}
                    onChange={(e) => setNewTransp((p) => ({ ...p, razon_social: e.target.value }))}
                    className="input-field"
                  />
                  <input
                    type="text"
                    placeholder="Registro MTC"
                    value={newTransp.registro_mtc}
                    onChange={(e) => setNewTransp((p) => ({ ...p, registro_mtc: e.target.value }))}
                    className="input-field"
                  />
                  <button
                    type="button"
                    onClick={handleCrearTransportista}
                    className="px-3 py-2 rounded-xl bg-[#01a59c] text-white text-xs font-bold cursor-pointer"
                  >
                    Guardar Transportista
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 4. Bienes a Trasladar */}
        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 space-y-3">
          <div className="text-xs font-bold text-[#01a59c] uppercase">Detalle de Bienes a Trasladar</div>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end">
            <div className="md:col-span-4">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Producto *</label>
              <SearchableSelect
                value={draftProdId}
                onChange={setDraftProdId}
                placeholder="Buscar producto..."
                options={(catalogos?.productos || []).map((p) => ({
                  value: p.id,
                  label: `${p.codigo ? `[${p.codigo}] ` : ''}${p.nombre}`,
                }))}
              />
            </div>

            <div className="md:col-span-2">
              <SearchableSelect
                label="Presentación"
                allowEmpty={false}
                value={draftPresId}
                onChange={(v) => setDraftPresId(v || '')}
                options={(productoSeleccionado?.presentaciones || []).map((pr) => ({
                  value: pr.id,
                  label: `${pr.nombre} (x${pr.multiplica_por})`
                }))}
              />
            </div>

            <div className="md:col-span-2">
              <SearchableSelect
                label={`Lote ${productoSeleccionado?.maneja_lotes ? '*' : '(Opc.)'}`}
                emptyOptionLabel="-- Sin lote --"
                value={draftLoteId}
                onChange={(v) => setDraftLoteId(v || '')}
                disabled={lotesDisponibles.length === 0}
                options={lotesDisponibles.map((l) => ({
                  value: l.id,
                  label: `${l.codigo_lote} (Disp: ${l.cantidad_disponible})`
                }))}
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Cantidad *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={draftCantidad}
                onChange={(e) => setDraftCantidad(e.target.value)}
                className="input-field"
              />
            </div>

            <div className="md:col-span-2 flex gap-2">
              <div className="flex-1">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Peso (kg)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={draftPeso}
                  onChange={(e) => setDraftPeso(e.target.value)}
                  className="input-field"
                />
              </div>
              <button
                type="button"
                onClick={handleAddItem}
                className="self-end px-3 py-2 rounded-xl bg-[#01a59c] text-white text-xs font-bold hover:opacity-90 cursor-pointer"
                title="Agregar ítem"
              >
                <PlusIcon className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                <tr>
                  <th className="px-3 py-2">#</th>
                  <th className="px-3 py-2">Producto</th>
                  <th className="px-3 py-2">Presentación</th>
                  <th className="px-3 py-2">Lote</th>
                  <th className="px-3 py-2 text-right">Cantidad</th>
                  <th className="px-3 py-2 text-right">Peso (kg)</th>
                  <th className="px-3 py-2 text-center">Quitar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-6 text-center text-slate-400">
                      Agregue bienes al traslado o seleccione una venta reciente para hidratarlos automáticamente.
                    </td>
                  </tr>
                ) : (
                  items.map((it, idx) => (
                    <tr key={`${it.producto_id}-${idx}`}>
                      <td className="px-3 py-2">{idx + 1}</td>
                      <td className="px-3 py-2 font-semibold">{it.producto_nombre}</td>
                      <td className="px-3 py-2">{it.presentacion_nombre}</td>
                      <td className="px-3 py-2 ">{it.codigo_lote || '-'}</td>
                      <td className="px-3 py-2 text-right  font-bold">{Number(it.cantidad).toFixed(2)}</td>
                      <td className="px-3 py-2 text-right ">{Number(it.peso_total || 0).toFixed(2)}</td>
                      <td className="px-3 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg cursor-pointer"
                        >
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Observaciones */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Descripción Adicional del Motivo</label>
            <input
              type="text"
              value={descripcionTraslado}
              onChange={(e) => setDescripcionTraslado(e.target.value)}
              placeholder="Ej: Despacho de mercadería solicitada..."
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Observaciones</label>
            <input
              type="text"
              value={observacion}
              onChange={(e) => setObservacion(e.target.value)}
              placeholder="Notas para el transportista o destinatario..."
              className="input-field"
            />
          </div>
        </div>
      </div>
    </Modal>
  )
}
