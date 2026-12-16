import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Printer, FileText, PlusCircle, Clock, CheckCircle2 } from 'lucide-react'
import { useVentaActivaStore } from '../store/useVentaActivaStore.js'
import { useAuthStore } from '../../../store/useAuthStore.js'
import ResumenProductosTabla from '../components/ResumenProductosTabla.jsx'
import MetodosPagoCarrusel from '../components/MetodosPagoCarrusel.jsx'
import DetallePagosList from '../components/DetallePagosList.jsx'
import InfoComplementaria from '../components/InfoComplementaria.jsx'
import BuscarClienteModal from '../components/BuscarClienteModal.jsx'
import AgregarProductoModal from '../components/AgregarProductoModal.jsx'
import ConfigurarCreditoModal from '../components/ConfigurarCreditoModal.jsx'
import { venderController } from '../controllers/venderController.js'
import tablasFijasService from '../../../utils/tablasFijas.js'
import { calcularTotalesVenta, calcularCronogramaCredito, getFechaLimaIso } from '../../../utils/Operaciones.js'
import { toast } from '../../../utils/toast.js'
import { usePrintCacheStore } from '../../../store/usePrintCacheStore.js'
import { printTicketVenta } from '../../../utils/ticketVentaPrint.js'
import { printVentaA4 } from '../../../utils/A4VentaPrint.js'
import { isValidUUID, buildClienteNuevoPayload, mergeClientePersistido } from '../utils/clienteHelper.js'

export default function Pagar() {
  const navigate = useNavigate()
  const location = useLocation()

  // Store global de la venta en curso
  const store = useVentaActivaStore()
  const authUser = useAuthStore((s) => s.user)
  const {
    preventaId: storePreventaId,
    tipoDocumento: storeTipoDoc,
    cliente: storeCliente,
    placa: storePlaca,
    cartItems: storeCartItems,
    clearVenta
  } = store

  // Priorizar location.state o store global
  const initialData = location.state || {}
  const [preventaId] = useState(initialData.preventaId || storePreventaId || null)
  const [tipoDocumento, setTipoDocumento] = useState(initialData.tipoDocumento || storeTipoDoc || 'boleta')
  const [cliente, setCliente] = useState(
    initialData.cliente || storeCliente || {
      id: '00000000-0000-0000-0000-000000000000',
      tipo_documento_id: '1',
      numero_documento: '99999999',
      nombre_razon_social: 'VARIOS'
    }
  )
  const [placa, setPlaca] = useState(initialData.alias || initialData.placa || storePlaca || '')

  // Productos en el carrito (estado local editable)
  const [cartItems, setCartItems] = useState(() => {
    if (initialData.cartItems && initialData.cartItems.length > 0) return initialData.cartItems
    if (storeCartItems && storeCartItems.length > 0) return storeCartItems
    return []
  })

  // Modales auxiliares para edición en este panel
  const [isBuscarClienteOpen, setIsBuscarClienteOpen] = useState(false)
  const [isAgregarProductoOpen, setIsAgregarProductoOpen] = useState(false)
  const [isCreditoModalOpen, setIsCreditoModalOpen] = useState(false)
  const [pendingMetodoCredito, setPendingMetodoCredito] = useState(null)
  const [creditoConfig, setCreditoConfig] = useState(null)

  const esClienteReal = useMemo(() => {
    const doc = String(cliente?.numero_documento || '').trim()
    const nom = String(cliente?.nombre_razon_social || cliente?.razonSocial || '').trim().toUpperCase()
    return Boolean(doc) && doc !== '99999999' && doc !== '00000000' && nom !== 'VARIOS'
  }, [cliente])

  // Totales calculados con Operaciones.js (sin redondeo)
  const totales = useMemo(() => {
    return calcularTotalesVenta(cartItems)
  }, [cartItems])

  // ── Métodos de Pago Disponibles desde Tablas Fijas (SUNAT / BD) ──
  const [metodosDisponibles, setMetodosDisponibles] = useState([])
  const [loadingMetodos, setLoadingMetodos] = useState(false)

  // ── Métodos de Pago Activos (Pagos Mixtos) ──
  const [pagos, setPagos] = useState(() => [
    {
      id: 'pago-1',
      metodo_id: '1',
      metodo_nombre: 'EFECTIVO',
      imagen_url: '/images/efectivo.png',
      color: '#28a745',
      monto: totales.total,
      referencia: ''
    }
  ])

  // Cargar lista de métodos de pago desde Tablas Fijas
  useEffect(() => {
    const fetchMetodos = async () => {
      setLoadingMetodos(true)
      const res = await tablasFijasService.getTiposMetodoPago()
      if (res.success && res.data.length > 0) {
        setMetodosDisponibles(res.data)
        setPagos((prevPagos) =>
          prevPagos.map((p) => {
            const match = res.data.find(
              (m) =>
                String(m.id) === String(p.metodo_id) ||
                m.nombre.toUpperCase() === (p.metodo_nombre || '').toUpperCase()
            )
            return {
              ...p,
              metodo_id: match ? match.id : p.metodo_id,
              metodo_nombre: match ? match.nombre : p.metodo_nombre,
              imagen_url: match ? match.imagen_url : p.imagen_url,
              color: match ? match.color : p.color
            }
          })
        )
      }
      setLoadingMetodos(false)
    }
    fetchMetodos()
  }, [])

  // Si solo hay un método de pago en la lista, actualizar automáticamente su monto al total
  const prevTotalRef = useRef(totales.total)
  useEffect(() => {
    if (pagos.length === 1 && prevTotalRef.current !== totales.total) {
      setPagos((prev) => [
        {
          ...prev[0],
          monto: totales.total
        }
      ])
    }
    prevTotalRef.current = totales.total
  }, [totales.total, pagos.length])

  // Información complementaria y estado post-pago
  const [observaciones, setObservaciones] = useState('')
  const [ordenCompra, setOrdenCompra] = useState('')
  const [guiaRemision, setGuiaRemision] = useState('')
  const [isProcessing, setIsProcessing] = useState(false)
  const [isReserving, setIsReserving] = useState(false)
  const [ventaProcesada, setVentaProcesada] = useState(null)
  const [countdown, setCountdown] = useState(50)
  const empresaInfo = usePrintCacheStore((s) => s.empresaInfo)
  const sucursalInfo = usePrintCacheStore((s) => s.sucursalInfo)
  const turnoInfo = usePrintCacheStore((s) => s.turnoInfo)
  const ensurePrintContext = usePrintCacheStore((s) => s.ensureContext)
  const cacheCliente = usePrintCacheStore((s) => s.cacheCliente)

  useEffect(() => {
    if (!authUser) return
    ensurePrintContext(authUser).catch(() => {})
  }, [
    authUser?.empresa_id,
    authUser?.branch_id,
    authUser?.active_acceso?.empresa_id,
    authUser?.active_acceso?.branch_id,
    ensurePrintContext
  ])

  // Sincronizar en background con store global ante cualquier edición
  useEffect(() => {
    if (ventaProcesada) return
    store.setCartItems(cartItems)
    store.setCliente(cliente)
    store.setTipoDocumento(tipoDocumento)
    store.setPlaca(placa)
    if (preventaId) store.setPreventaId(preventaId)
  }, [cartItems, cliente, tipoDocumento, placa, preventaId, ventaProcesada])

  const handleNuevaPreventa = useCallback(() => {
    clearVenta()
    navigate('/vender', { state: null, replace: true })
  }, [clearVenta, navigate])

  useEffect(() => {
    if (!ventaProcesada) return
    if (countdown <= 0) {
      handleNuevaPreventa()
      return
    }
    const timer = setTimeout(() => {
      setCountdown((prev) => prev - 1)
    }, 1000)
    return () => clearTimeout(timer)
  }, [ventaProcesada, countdown, handleNuevaPreventa])

  // Cálculos de Pagos y Vuelto
  const esPagoCreditoItem = (p) =>
    String(p?.metodo_id) === '4' || String(p?.metodo_nombre || '').toUpperCase().includes('CREDITO')

  const tieneCredito = useMemo(() => pagos.some(esPagoCreditoItem), [pagos])
  const tieneContado = useMemo(() => pagos.some((p) => !esPagoCreditoItem(p)), [pagos])

  // Si cambia el total estando en Crédito, recalcular automáticamente el cronograma
  useEffect(() => {
    if (!tieneCredito || !creditoConfig) return
    if (totales.total <= 0) {
      setCreditoConfig(null)
      return
    }
    const recalc = calcularCronogramaCredito({
      totalVisual: totales.total,
      cantDiasCredito: creditoConfig.cant_dias_credito,
      cantCuotas: creditoConfig.cant_cuotas,
      fechaEmision: getFechaLimaIso()
    })
    if (recalc.valid) {
      setCreditoConfig({
        cant_dias_credito: recalc.cant_dias_credito,
        cant_cuotas: recalc.cant_cuotas,
        fecha_vencimiento: recalc.fecha_vencimiento,
        cuotas: recalc.cuotas
      })
    }
  }, [totales.total, tieneCredito])

  const totalPagado = useMemo(() => {
    return pagos.reduce((sum, p) => sum + Number(p.monto || 0), 0)
  }, [pagos])

  const vuelto = useMemo(() => {
    if (tieneCredito) return 0
    return Math.max(0, Number((totalPagado - totales.total).toFixed(2)))
  }, [totalPagado, totales.total, tieneCredito])

  const saldoPendiente = useMemo(() => {
    if (tieneCredito) return 0
    return Math.max(0, Number((totales.total - totalPagado).toFixed(2)))
  }, [totalPagado, totales.total, tieneCredito])

  const handleSelectCliente = (nuevoCliente) => {
    setCliente(nuevoCliente)
    const doc = String(nuevoCliente?.numero_documento || '').trim()
    const nom = String(nuevoCliente?.nombre_razon_social || nuevoCliente?.razonSocial || '').trim().toUpperCase()
    const nuevoEsReal = Boolean(doc) && doc !== '99999999' && doc !== '00000000' && nom !== 'VARIOS'
    if (!nuevoEsReal && tieneCredito) {
      setPagos([])
      setCreditoConfig(null)
      toast.warning('Crédito removido', 'El cliente genérico (99999999) no puede comprar al crédito.')
    }
    toast.success('Cliente asignado', nuevoCliente.nombre_razon_social || nuevoCliente.razonSocial)
  }

  const handleAgregarProducto = (nuevoItem) => {
    setCartItems((prevItems) => {
      const idx = prevItems.findIndex((i) => i.uniqueId === nuevoItem.uniqueId)
      if (idx >= 0) {
        const copy = [...prevItems]
        copy[idx].cantidad = Number((copy[idx].cantidad + 1).toFixed(2))
        return copy
      }
      return [
        ...prevItems,
        {
          ...nuevoItem,
          cantidad: 1,
          precio_unitario: nuevoItem.precio,
          descuento: 0,
          tarifa: 'menor'
        }
      ]
    })
    toast.success('Producto agregado', nuevoItem.nombre_completo)
  }

  const handleUpdateCantidad = (uniqueId, nuevaCant) => {
    setCartItems((prev) =>
      prev.map((item) =>
        item.uniqueId === uniqueId ? { ...item, cantidad: Math.max(0.01, nuevaCant) } : item
      )
    )
  }

  const handleUpdatePrecio = (uniqueId, nuevoPrecio) => {
    setCartItems((prev) =>
      prev.map((item) =>
        item.uniqueId === uniqueId ? { ...item, precio_unitario: Math.max(0, nuevoPrecio) } : item
      )
    )
  }

  const handleUpdateDescuento = (uniqueId, nuevoDesc) => {
    setCartItems((prev) =>
      prev.map((item) =>
        item.uniqueId === uniqueId ? { ...item, descuento: Math.max(0, nuevoDesc) } : item
      )
    )
  }

  const handleRemoveItem = (uniqueId) => {
    setCartItems((prev) => prev.filter((item) => item.uniqueId !== uniqueId))
  }

  // ── Manejadores de métodos de pago ──
  const handleSelectMetodoCarrusel = (metodo) => {
    const esCreditoSel =
      String(metodo.id) === '4' || String(metodo.nombre || '').toUpperCase().includes('CREDITO')

    if (esCreditoSel) {
      if (!esClienteReal) {
        toast.warning('Cliente obligatorio para Crédito', 'Debe seleccionar un cliente real (no 99999999) antes de elegir Crédito.')
        setIsBuscarClienteOpen(true)
        return
      }
      if (tieneContado) {
        toast.warning('Sin pago mixto con Crédito', 'Elimine primero los métodos de pago al contado para configurar Crédito.')
        return
      }
      if (totales.total <= 0) {
        toast.error('Total inválido', 'El monto total de la venta debe ser mayor a S/ 0.00 para otorgar crédito.')
        return
      }
      setPendingMetodoCredito(metodo)
      setIsCreditoModalOpen(true)
      return
    }

    if (tieneCredito) {
      toast.warning('Crédito activo', 'El pago al crédito no admite pagos mixtos con contado.')
      return
    }

    const yaExiste = pagos.some(
      (p) =>
        String(p.metodo_id) === String(metodo.id) ||
        String(p.metodo_nombre).toUpperCase() === String(metodo.nombre).toUpperCase()
    )
    if (yaExiste) {
      toast.info('Método ya agregado', `El método ${metodo.nombre} ya está en la lista de pagos.`)
      return
    }

    if (totalPagado >= totales.total && totales.total > 0) {
      toast.warning(
        'Pago completo',
        'El total de la venta ya ha sido cubierto. Modifique los montos existentes si desea agregar otro método.'
      )
      return
    }

    const montoInicial = saldoPendiente > 0 ? saldoPendiente : 0

    setPagos((prev) => [
      ...prev,
      {
        id: `pago-${Date.now()}`,
        metodo_id: metodo.id,
        metodo_nombre: metodo.nombre,
        imagen_url: metodo.imagen_url,
        color: metodo.color,
        monto: montoInicial,
        referencia: ''
      }
    ])
  }

  const handleConfirmCreditoConfig = (config) => {
    const metodoCred = pendingMetodoCredito ||
      metodosDisponibles.find((m) => String(m.id) === '4' || String(m.nombre || '').toUpperCase().includes('CREDITO')) || {
      id: '4',
      nombre: 'CREDITO',
      imagen_url: '/images/credito.png',
      color: '#6c757d'
    }

    setCreditoConfig(config)
    setPagos([
      {
        id: `pago-credito-${Date.now()}`,
        metodo_id: metodoCred.id,
        metodo_nombre: metodoCred.nombre,
        imagen_url: metodoCred.imagen_url,
        color: metodoCred.color,
        monto: totales.total,
        referencia: `${config.cant_cuotas} cuota(s) · ${config.cant_dias_credito}d`
      }
    ])
    setIsCreditoModalOpen(false)
    setPendingMetodoCredito(null)
  }

  const handleUpdateMontoPago = (index, nuevoMonto) => {
    setPagos((prev) =>
      prev.map((p, idx) => (idx === index ? { ...p, monto: Math.max(0, nuevoMonto) } : p))
    )
  }

  const handleUpdateReferenciaPago = (index, nuevaRef) => {
    setPagos((prev) =>
      prev.map((p, idx) => {
        if (idx !== index) return p
        const esEfectivo = (p.metodo_nombre || '').toUpperCase().includes('EFECTIVO')
        return { ...p, referencia: esEfectivo ? '' : nuevaRef }
      })
    )
  }

  const handleRemovePago = (index) => {
    const removed = pagos[index]
    if (removed && esPagoCreditoItem(removed)) {
      setCreditoConfig(null)
    }
    setPagos((prev) => prev.filter((_, idx) => idx !== index))
  }

  // ── SINCRONIZAR PREVENTA ACTUALIZADA EN BD (Helper) ──
  const buildPreventaPayload = (clienteObj) => {
    const sanitizedClienteId = clienteObj?.id && isValidUUID(clienteObj.id) ? clienteObj.id : null

    return {
      cliente_id: sanitizedClienteId,
      cliente_nuevo: buildClienteNuevoPayload(clienteObj),
      tipo_documento: tipoDocumento,
      placa: placa || null,
      alias: placa || null,
      gravado: totales.gravado,
      exonerado: totales.exonerado,
      inafecto: totales.inafecto,
      gratuito: totales.gratuito,
      icbper: totales.icbper,
      igv: totales.igv,
      total: totales.total,
      items: cartItems.map((item) => ({
        producto_id: item.producto_id,
        presentacion_id: item.presentacion_id || null,
        cantidad: Number(item.cantidad),
        precio_unitario: Number(item.precio_unitario),
        tarifa_aplicada: String(item.tarifa || 'menor').toUpperCase(),
        descuento: Number(item.descuento || 0),
        tipo_afectacion_igv: String(item.tipo_afectacion_igv || item.tipo_tributo_id || '10'),
        gratuito: Boolean(item.gratuito || item.es_gratuito)
      }))
    }
  }

  const sincronizarPreventaActualizada = async () => {
    if (!preventaId) return null

    const res = await venderController.actualizarPreventa(preventaId, buildPreventaPayload(cliente))
    let clientePersistido = cliente
    if (res.success) {
      clientePersistido = mergeClientePersistido(cliente, res.data)
      if (clientePersistido !== cliente) {
        setCliente(clientePersistido)
        store.setCliente(clientePersistido)
      }
    }
    return { ...res, clientePersistido }
  }

  // ── BOTÓN RESERVAR: Dejar la preventa pendiente y volver a Vender vacío ──
  const handleReservar = async () => {
    if (!cartItems || cartItems.length === 0) {
      toast.info('Preventa vacía', 'No hay productos en la preventa para reservar.')
      return
    }

    setIsReserving(true)
    try {
      if (preventaId) {
        // Asegurar que la preventa quede actualizada con los últimos cambios hechos en este panel
        const syncRes = await sincronizarPreventaActualizada()
        if (syncRes && !syncRes.success) {
          toast.error('Error al reservar', syncRes.message || 'No se pudo actualizar la preventa como reserva.')
          return
        }
      } else {
        const createRes = await venderController.crearPreventa(buildPreventaPayload(cliente))
        if (!createRes.success) {
          toast.error('Error al reservar', createRes.message || 'No se pudo guardar la preventa como reserva.')
          return
        }
      }
      toast.success(
        'Preventa reservada',
        `La preventa ha quedado guardada en estado pendiente.`
      )
      // Limpiar store y estado para una nueva preventa completamente limpia
      clearVenta()
      navigate('/vender', { state: null, replace: true })
    } catch (err) {
      console.error('Error al reservar preventa:', err)
      toast.error('Error al reservar', 'No se pudo guardar la preventa como reserva.')
    } finally {
      setIsReserving(false)
    }
  }

  // ── BOTÓN PAGAR: Confirmar y Procesar la Venta Final ──
  const handlePagar = async () => {
    if (!cartItems || cartItems.length === 0) {
      toast.error('Preventa vacía', 'Debe haber al menos un producto en la venta.')
      return
    }

    if (totales.total < 0 || pagos.some((p) => Number(p.monto || 0) < 0)) {
      toast.error('Montos no válidos', 'No se permiten montos negativos en la venta o pagos.')
      return
    }

    if (pagos.length === 0) {
      toast.error('Seleccione un método de pago', 'Debe agregar al menos un método de pago.')
      return
    }

    if (tieneCredito && tieneContado) {
      toast.error('Combinación no permitida', 'No se permite pago mixto entre Crédito y contado.')
      return
    }

    if (tieneCredito) {
      if (!esClienteReal) {
        toast.error('Cliente obligatorio para Crédito', 'Seleccione un cliente real (no 99999999).')
        setIsBuscarClienteOpen(true)
        return
      }
      if (totales.total <= 0) {
        toast.error('Total inválido', 'El monto total para vender al crédito debe ser mayor a S/ 0.00.')
        return
      }
      if (!creditoConfig || !creditoConfig.cuotas?.length) {
        toast.warning('Configure las cuotas', 'Complete los días y cuotas de crédito antes de confirmar.')
        setIsCreditoModalOpen(true)
        return
      }
    } else if (totalPagado < totales.total) {
      toast.error(
        'Pago insuficiente',
        `Faltan S/. ${saldoPendiente.toFixed(2)} para cubrir el total de la venta.`
      )
      return
    }

    // Validar RUC para facturas
    if (tipoDocumento === 'factura') {
      const doc = String(cliente?.numero_documento || '').trim()
      if (doc.length !== 11) {
        toast.error('Cliente no válido para Factura', 'Para emitir Factura debe asignar un cliente con RUC (11 dígitos).')
        return
      }
    }

    // Validar Regla Fiscal SUNAT (RN-V03): Total >= 700 exige identificar al cliente
    const docCliente = String(cliente?.numero_documento || '').trim()
    const esClienteGenerico = !docCliente || docCliente === '99999999' || docCliente === '00000000'
    if (totales.total >= 700 && esClienteGenerico && tipoDocumento !== 'vale') {
      toast.error(
        'Identificación obligatoria (SUNAT)',
        'Para ventas mayores o iguales a S/. 700.00 SUNAT exige identificar al cliente con DNI o RUC.'
      )
      setIsBuscarClienteOpen(true)
      return
    }

    setIsProcessing(true)

    let clienteActual = cliente

    // Si hubo modificaciones en items/cliente/tipoDoc, sincronizar la preventa en BD antes de facturar
    if (preventaId) {
      try {
        const syncRes = await sincronizarPreventaActualizada()
        if (syncRes?.clientePersistido) {
          clienteActual = syncRes.clientePersistido
        }
      } catch (err) {
        console.warn('Error sincronizando cambios de preventa antes de pagar:', err)
      }
    }

    const payload = {
      preventa_id: preventaId || null,
      tipo_documento: tipoDocumento,
      cliente_id: isValidUUID(clienteActual?.id) ? clienteActual.id : null,
      cliente_nuevo: buildClienteNuevoPayload(clienteActual),
      placa: placa || null,
      alias: placa || null,
      observaciones,
      orden_compra: ordenCompra,
      guia_remision: guiaRemision,
      tipo_pago_id: tieneCredito ? '2' : '1',
      es_credito: tieneCredito,
      credito_config: tieneCredito ? creditoConfig : null,
      pagos: pagos.map((p) => {
        const esEfectivo = (p.metodo_nombre || '').toUpperCase().includes('EFECTIVO')
        return {
          tipo_metodo_pago_id: p.metodo_id,
          metodo: p.metodo_nombre,
          monto: p.monto,
          referencia: esEfectivo ? null : (p.referencia || null)
        }
      }),
      gravado: totales.gravado,
      exonerado: totales.exonerado,
      inafecto: totales.inafecto,
      gratuito: totales.gratuito,
      icbper: totales.icbper,
      igv: totales.igv,
      total: totales.total,
      vuelto: vuelto,
      items: cartItems.map((item) => ({
        producto_id: item.producto_id,
        presentacion_id: item.presentacion_id || null,
        nombre: item.nombre_completo,
        cantidad: Number(item.cantidad),
        precio_unitario: Number(item.precio_unitario),
        tarifa_aplicada: String(item.tarifa || 'menor').toUpperCase(),
        descuento: Number(item.descuento || 0),
        tipo_afectacion_igv: String(item.tipo_afectacion_igv || item.tipo_tributo_id || '10'),
        gratuito: Boolean(item.gratuito || item.es_gratuito)
      }))
    }

    const res = await venderController.registrarVenta(payload)
    setIsProcessing(false)

    if (res.success) {
      const dataResp = res.data || {}
      const ventaImpresion = {
        ...dataResp,
        tipo_documento: tipoDocumento,
        tipo_comprobante_id: dataResp.tipo_comprobante_id || tipoDocumento,
        numero:
          dataResp.numero ||
          (dataResp.serie ? `${dataResp.serie}-${String(dataResp.correlativo || '').padStart(8, '0')}` : ''),
        fecha_emision: dataResp.fecha_emision || new Date().toISOString(),
        empresa_ruc: empresaInfo?.ruc || authUser?.empresa_ruc || authUser?.empresa?.ruc || undefined,
        empresa_nombre:
          empresaInfo?.razon_social ||
          empresaInfo?.nombre_comercial ||
          authUser?.empresa_nombre ||
          authUser?.empresa?.razon_social ||
          undefined,
        empresa_direccion:
          empresaInfo?.direccion ||
          empresaInfo?.direccion_fiscal ||
          authUser?.empresa_direccion ||
          undefined,
        telefono_uno: empresaInfo?.telefono1 || empresaInfo?.telefono || undefined,
        telefono_dos: empresaInfo?.telefono2 || undefined,
        logo_url: empresaInfo?.logo_url || undefined,
        sucursal_nombre:
          sucursalInfo?.nombre_comercial ||
          sucursalInfo?.nombre ||
          authUser?.sucursal_nombre ||
          authUser?.branch_nombre ||
          authUser?.sucursal?.nombre ||
          undefined,
        sucursal_direccion:
          sucursalInfo?.direccion ||
          authUser?.sucursal_direccion ||
          authUser?.branch_direccion ||
          authUser?.sucursal?.direccion ||
          undefined,
        cliente_nombre: clienteActual?.nombre_razon_social || clienteActual?.razonSocial || 'VARIOS',
        cliente_numero_documento: clienteActual?.numero_documento || '99999999',
        cliente_direccion: clienteActual?.direccion || '',
        cliente_celular: clienteActual?.telefono || clienteActual?.celular || '',
        placa: placa || null,
        modalidad_pago: tieneCredito ? 'CREDITO' : 'CONTADO',
        cant_dias_credito: tieneCredito ? (creditoConfig?.cant_dias_credito || 0) : 0,
        tipo_pago_id: tieneCredito ? '2' : '1',
        observaciones,
        orden_compra: ordenCompra,
        guia_remision: guiaRemision,
        gravadas: totales.gravado,
        exoneradas: totales.exonerado,
        inafectas: totales.inafecto,
        icbper: totales.icbper,
        igv: totales.igv,
        total: totales.total,
        vuelto,
        items: cartItems.map((item) => ({
          producto_codigo: item.codigo || item.sku || '-',
          producto_nombre: item.nombre_completo || item.nombre,
          unidad_medida: item.unidad_medida || item.presentacion_um || 'NIU',
          cantidad: Number(item.cantidad),
          precio_unitario: Number(item.precio_unitario),
          descuento: Number(item.descuento || 0),
          total: Number(
            Math.max(0, Number(item.cantidad) * Number(item.precio_unitario) - Number(item.descuento || 0)).toFixed(2)
          )
        })),
        pagos: pagos.map((p) => ({
          metodo_nombre: p.metodo_nombre,
          monto: Number(p.monto || 0),
          referencia: p.referencia || ''
        }))
      }

      toast.success(
        tieneCredito ? 'Venta al crédito registrada' : 'Venta procesada con éxito',
        tieneCredito
          ? `Comprobante emitido al crédito en ${creditoConfig?.cant_cuotas || 1} cuota(s) y registrado en Cuentas por Cobrar.`
          : `Comprobante ${ventaImpresion.numero || ''} emitido correctamente por S/. ${totales.total.toFixed(2)}`
      )

      cacheCliente(clienteActual)
      clearVenta()
      setVentaProcesada(ventaImpresion)
      setCountdown(50)
      await printTicketVenta(ventaImpresion, { empresaInfo, sucursalInfo, turnoInfo })
    } else {
      toast.error('Error al procesar pago', res.message || 'No se pudo registrar la venta.')
    }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] -m-4 sm:-m-6 overflow-hidden">
      {ventaProcesada && (
        <div className="bg-emerald-600/95 dark:bg-emerald-900/90 text-white px-4 sm:px-6 py-2 flex items-center justify-between gap-3 shrink-0 shadow-sm z-20">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold min-w-0">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-100" />
            <span className="truncate">
              Venta procesada{ventaProcesada.numero ? ` · Comprobante ${ventaProcesada.numero}` : ''}. Lista para imprimir en Ticket (80mm) o A4 PDF.
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold bg-black/20 px-2.5 py-1 rounded-lg shrink-0">
            <Clock className="w-3.5 h-3.5" />
            <span>Redirección en {countdown}s</span>
          </div>
        </div>
      )}

      {/* ── CUERPO PRINCIPAL: 2 PANELES (RESUMEN EDITABLE IZQ, PAGOS DER) ── */}
      <div className={`flex-1 p-3 sm:p-4 overflow-hidden grid grid-cols-1 lg:grid-cols-12 gap-3 min-h-0 ${ventaProcesada ? 'pointer-events-none opacity-80 select-none' : ''}`}>
        {/* PANEL IZQUIERDO: Resumen Editable de Preventa (Cliente, Tipo Doc, Productos) */}
        <div className="lg:col-span-7 flex flex-col h-full min-h-0 overflow-hidden">
          <ResumenProductosTabla
            cartItems={cartItems}
            cliente={cliente}
            setCliente={setCliente}
            tipoDocumento={tipoDocumento}
            setTipoDocumento={setTipoDocumento}
            placa={placa}
            setPlaca={setPlaca}
            onOpenBuscarCliente={() => setIsBuscarClienteOpen(true)}
            onOpenAgregarProducto={() => setIsAgregarProductoOpen(true)}
            onUpdateCantidad={handleUpdateCantidad}
            onUpdatePrecio={handleUpdatePrecio}
            onUpdateDescuento={handleUpdateDescuento}
            onRemoveItem={handleRemoveItem}
          />
        </div>

        {/* PANEL DERECHO: Detalle de Pagos + Carrusel de Métodos + Info Complementaria */}
        <div className="lg:col-span-5 flex flex-col h-full min-h-0 overflow-hidden dark:bg-slate-900/70 backdrop-blur-md rounded-2xl border dark:border-slate-800 shadow-sm p-4 justify-between gap-3">
          {/* 1. Detalle de Pagos Mixtos y Banner de Tipo Comprobante */}
          <div className="overflow-y-auto">
            <DetallePagosList
              pagos={pagos}
              tipoDocumento={tipoDocumento}
              creditoConfig={creditoConfig}
              onEditCredito={() => setIsCreditoModalOpen(true)}
              onUpdateMontoPago={handleUpdateMontoPago}
              onUpdateReferenciaPago={handleUpdateReferenciaPago}
              onRemovePago={handleRemovePago}
            />
          </div>

          {/* 2. Carrusel Horizontal de Métodos de Pago */}
          <div className="shrink-0 pt-2 border-t border-slate-200/80 dark:border-slate-800">
            <div className="flex items-center justify-between mb-1.5">
              <span className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Métodos Disponibles
              </span>
              {totalPagado >= totales.total && totales.total > 0 && (
                <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded">
                  {tieneCredito ? 'Crédito configurado' : 'Pago completo'}
                </span>
              )}
            </div>
            <MetodosPagoCarrusel
              metodos={metodosDisponibles}
              loading={loadingMetodos}
              onSelectMetodo={handleSelectMetodoCarrusel}
              selectedMetodos={pagos}
              isPagoCompleto={totalPagado >= totales.total && totales.total > 0}
              esClienteReal={esClienteReal}
              tieneCredito={tieneCredito}
              tieneContado={tieneContado}
            />
          </div>

          {/* 3. Información Complementaria (Vuelto, Observaciones, O/C, Guía) */}
          <div className="shrink-0">
            <InfoComplementaria
              vuelto={vuelto}
              saldoPendiente={saldoPendiente}
              observaciones={observaciones}
              setObservaciones={setObservaciones}
              ordenCompra={ordenCompra}
              setOrdenCompra={setOrdenCompra}
              guiaRemision={guiaRemision}
              setGuiaRemision={setGuiaRemision}
            />
          </div>
        </div>
      </div>

      {/* ── FOOTER TOTALIZADOR CON BOTÓN RESERVAR Y PAGAR ── */}
      <div className="bg-slate-300/90 dark:bg-slate-900/90 backdrop-blur-md border-t border-slate-300/70 dark:border-slate-800 px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3 sm:gap-4 shrink-0 shadow-lg z-20">
        {/* Desglose de Totales Fiscales a la Izquierda */}
        <div className="flex-1 flex items-center gap-3 sm:gap-6 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 min-w-0 flex-wrap">
          <div>
            <span className="text-slate-600 font-semibold dark:text-slate-500 mr-1">Gravado</span>
            <strong className="font-bold text-slate-900 dark:text-white">{totales.gravado.toFixed(2)}</strong>
          </div>

          <div>
            <span className="text-slate-600 font-semibold dark:text-slate-500 mr-1">IGV</span>
            <strong className="font-bold text-slate-900 dark:text-white">{totales.igv.toFixed(2)}</strong>
          </div>

          {totales.exonerado > 0 && (
            <div>
              <span className="text-sky-700 dark:text-sky-400 font-semibold mr-1">Exonerado</span>
              <strong className="font-bold text-sky-950 dark:text-sky-200">{totales.exonerado.toFixed(2)}</strong>
            </div>
          )}

          {totales.inafecto > 0 && (
            <div>
              <span className="text-amber-700 dark:text-amber-400 font-semibold mr-1">Inafecto</span>
              <strong className="font-bold text-amber-950 dark:text-amber-200">{totales.inafecto.toFixed(2)}</strong>
            </div>
          )}

          {totales.gratuito > 0 && (
            <div>
              <span className="text-purple-700 dark:text-purple-400 font-semibold mr-1">Gratuito</span>
              <strong className="font-bold text-purple-950 dark:text-purple-200">{totales.gratuito.toFixed(2)}</strong>
            </div>
          )}

          {totales.icbper > 0 && (
            <div>
              <span className="text-emerald-700 dark:text-emerald-400 font-semibold mr-1">ICBPER</span>
              <strong className="font-bold text-emerald-950 dark:text-emerald-200">{totales.icbper.toFixed(2)}</strong>
            </div>
          )}
        </div>

        {/* Centro: Total Destacado (Caja Verde Aqua) */}
        <div className="flex items-center justify-center shrink-0">
          <div className="bg-[#01a59c] text-white w-36 sm:w-56 py-2.5 sm:py-3 rounded-2xl shadow-md flex items-center justify-center gap-1.5 transition-transform">
            <span className="text-sm sm:text-base font-bold opacity-80">S/</span>
            <span className="text-xl sm:text-3xl font-extrabold tracking-tight">
              {totales.total.toFixed(2)}
            </span>
          </div>
        </div>

        {/* Derecha: Botones de acción (RESERVAR/PAGAR o Post-Pago: A4, TICKET, NUEVA PREVENTA) */}
        <div className="flex-1 flex justify-end items-center gap-2 sm:gap-3 shrink-0">
          {ventaProcesada ? (
            <>
              <button
                type="button"
                onClick={() => printVentaA4(ventaProcesada)}
                className="px-3 sm:px-4 justify-center bg-sky-600 hover:bg-sky-700 text-white py-2.5 sm:py-3.5 rounded-2xl text-xs sm:text-base font-black tracking-wide shadow-md transition-all duration-200 flex items-center gap-1.5 transform active:scale-95 cursor-pointer"
                title="Imprimir comprobante en formato A4 PDF"
              >
                <FileText className="w-4 h-4 sm:w-5 sm:h-5" />
                <span>A4</span>
              </button>

              <button
                type="button"
                onClick={() => printTicketVenta(ventaProcesada)}
                className="px-3 sm:px-4 justify-center bg-slate-700 hover:bg-slate-800 text-white py-2.5 sm:py-3.5 rounded-2xl text-xs sm:text-base font-black tracking-wide shadow-md transition-all duration-200 flex items-center gap-1.5 transform active:scale-95 cursor-pointer"
                title="Imprimir en formato Ticket térmico 80mm"
              >
                <Printer className="w-4 h-4 sm:w-5 sm:h-5" />
                <span>TICKET</span>
              </button>

              <button
                type="button"
                onClick={handleNuevaPreventa}
                className="px-3 sm:px-5 justify-center bg-[#01473d] hover:bg-[#025a4d] text-white py-2.5 sm:py-3.5 rounded-2xl text-xs sm:text-base font-black tracking-wide shadow-[0_6px_16px_rgba(1,71,61,0.35)] transition-all duration-200 flex items-center gap-1.5 transform active:scale-95 cursor-pointer"
                title="Ir inmediatamente a una nueva preventa"
              >
                <PlusCircle className="w-4 h-4 sm:w-5 sm:h-5" />
                <span>NUEVA PREVENTA ({countdown}s)</span>
              </button>
            </>
          ) : (
            <>
              {/* Botón RESERVAR */}
              <button
                type="button"
                onClick={handleReservar}
                disabled={isProcessing || isReserving}
                className="w-28 sm:w-40 justify-center bg-amber-600 hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed text-white py-2.5 sm:py-3.5 rounded-2xl text-sm sm:text-lg font-black tracking-wide shadow-md transition-all duration-200 flex items-center gap-1.5 transform active:scale-95 cursor-pointer"
                title="Dejar en preventa pendiente y volver a nueva venta vacía"
              >
                {isReserving ? 'Guardando...' : 'RESERVAR'}
              </button>

              {/* Botón PAGAR */}
              <button
                type="button"
                onClick={handlePagar}
                disabled={isProcessing || isReserving}
                className="w-32 sm:w-48 justify-center bg-[#01473d] hover:bg-[#025a4d] disabled:opacity-50 disabled:cursor-not-allowed text-white py-2.5 sm:py-3.5 rounded-2xl text-base sm:text-2xl font-black tracking-wide shadow-[0_6px_16px_rgba(1,71,61,0.35)] hover:shadow-[0_10px_24px_rgba(1,71,61,0.45)] transition-all duration-200 flex items-center gap-2 transform active:scale-95 cursor-pointer"
                title="Confirmar y Registrar Pago"
              >
                {isProcessing ? 'Procesando...' : 'PAGAR'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* ── MODAL AUXILIAR: Buscar / Asignar Cliente ── */}
      <BuscarClienteModal
        isOpen={isBuscarClienteOpen}
        onClose={() => setIsBuscarClienteOpen(false)}
        onSelectCliente={handleSelectCliente}
      />

      {/* ── MODAL AUXILIAR: Buscar / Agregar Producto Directamente ── */}
      <AgregarProductoModal
        isOpen={isAgregarProductoOpen}
        onClose={() => setIsAgregarProductoOpen(false)}
        onAgregarItem={handleAgregarProducto}
      />

      {/* ── MODAL AUXILIAR: Configuración de Pago al Crédito ── */}
      <ConfigurarCreditoModal
        isOpen={isCreditoModalOpen}
        onClose={() => {
          setIsCreditoModalOpen(false)
          setPendingMetodoCredito(null)
        }}
        cliente={cliente}
        totalVenta={totales.total}
        initialConfig={creditoConfig}
        onConfirm={handleConfirmCreditoConfig}
      />
    </div>
  )
}
