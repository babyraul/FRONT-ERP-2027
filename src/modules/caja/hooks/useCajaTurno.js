import { useEffect, useState, useCallback, useMemo, useRef } from 'react'
import { cajaController, createIdempotencyKey } from '../controllers/caja.js'
import { toast } from '../../../utils/toast.js'
import { useAuthStore } from '../../../store/useAuthStore.js'
import { usePermission } from '../../../hooks/usePermission'
import { useRefresh } from '../../../hooks/useRefresh.js'
import { imprimirTicketMovimiento, imprimirTicketCierre } from '../../../utils/ticketPrint.js'

export function useCajaTurno() {
  const { hasPermission } = usePermission()
  const puedeVerTotales = hasPermission('caja.ver_totales_cierre')
  const puedeAperturarCaja = hasPermission('caja.aperturar_caja')
  const puedeListarCajasAbiertas = hasPermission('caja.listar_cajas_abiertas')
  const puedeAnularMovimiento = hasPermission('caja.anular_movimiento')
  const puedeVerAuditoria = hasPermission('caja.ver_auditoria')
  const canEditar = hasPermission('cajas.editar') || hasPermission('cajas.crear')
  const { user } = useAuthStore()
  const branchId = user?.active_acceso?.branch_id

  const [turnoActivo, setTurnoActivo] = useState(null)
  const [cajasConfiguradas, setCajasConfiguradas] = useState([])
  const [cajasAbiertasOtros, setCajasAbiertasOtros] = useState([])
  const [metodosPago, setMetodosPago] = useState([])
  const [movimientosTurno, setMovimientosTurno] = useState([])
  const [ventasTurno, setVentasTurno] = useState([])
  const [auditoriaTurno, setAuditoriaTurno] = useState([])
  const [loading, setLoading] = useState(true)

  const [activeTab, setActiveTab] = useState('movimientos') // 'movimientos' | 'ventas' | 'auditoria'

  const [isAperturaOpen, setAperturaOpen] = useState(false)
  const [isCierreOpen, setCierreOpen] = useState(false)
  const [isMovimientoOpen, setMovimientoOpen] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [loadingOverlay, setLoadingOverlay] = useState({ open: false, title: '', message: '' })
  const [showReloadModal, setShowReloadModal] = useState(false)

  const [anularTarget, setAnularTarget] = useState(null)
  const [motivoAnulacion, setMotivoAnulacion] = useState('')
  const [anulando, setAnulando] = useState(false)

  const [expandedMovimientoId, setExpandedMovimientoId] = useState(null)
  const [arqueosMap, setArqueosMap] = useState({})
  const [loadingArqueoId, setLoadingArqueoId] = useState(null)

  const requestIdRef = useRef(0)
  const actionLockRef = useRef(false)
  const aperturaIdemRef = useRef(createIdempotencyKey())
  const movimientoIdemRef = useRef(createIdempotencyKey())
  const cierreIdemRef = useRef(createIdempotencyKey())
  const anulacionIdemRef = useRef(createIdempotencyKey())

  const toggleVerArqueo = useCallback(
    async (movimientoId) => {
      if (expandedMovimientoId === movimientoId) {
        setExpandedMovimientoId(null)
        return
      }
      setExpandedMovimientoId(movimientoId)
      if (!arqueosMap[movimientoId]) {
        setLoadingArqueoId(movimientoId)
        try {
          const res = await cajaController.getArqueoPorMovimiento(movimientoId)
          if (res.success && res.data) {
            setArqueosMap((prev) => ({ ...prev, [movimientoId]: res.data }))
          }
        } finally {
          setLoadingArqueoId(null)
        }
      }
    },
    [expandedMovimientoId, arqueosMap]
  )

  const loadData = useCallback(async () => {
    const reqId = ++requestIdRef.current
    setLoading(true)
    try {
      const [resActivo, resConfig, resMetodos, resAbiertas] = await Promise.all([
        cajaController.getTurnoActivo(),
        cajaController.getCajasConfiguradas(),
        cajaController.getMetodosPago(),
        puedeListarCajasAbiertas ? cajaController.getTurnosAbiertos() : Promise.resolve({ success: true, data: [] })
      ])
      if (reqId !== requestIdRef.current) return

      if (resConfig.success) setCajasConfiguradas(resConfig.data)
      if (resMetodos.success) setMetodosPago(resMetodos.data)
      setCajasAbiertasOtros(puedeListarCajasAbiertas && resAbiertas?.success ? resAbiertas.data : [])

      if (resActivo.success && resActivo.data?.id) {
        const turnoId = resActivo.data.id
        const [resDetalle, resMov, resAud] = await Promise.all([
          cajaController.getTurnoDetalle(turnoId),
          cajaController.getMovimientos(turnoId),
          puedeVerAuditoria ? cajaController.getAuditoriaTurno(turnoId) : Promise.resolve({ success: true, data: [] })
        ])
        if (reqId !== requestIdRef.current) return

        if (resDetalle.success && resDetalle.data) {
          setTurnoActivo(resDetalle.data)
          setVentasTurno(resDetalle.data.ventas || [])
        } else {
          setTurnoActivo(resActivo.data)
          setVentasTurno([])
        }
        if (resMov.success) setMovimientosTurno(resMov.data)
        if (resAud.success) setAuditoriaTurno(resAud.data)
      } else {
        setTurnoActivo(null)
        setMovimientosTurno([])
        setVentasTurno([])
        setAuditoriaTurno([])
      }
    } finally {
      if (reqId === requestIdRef.current) setLoading(false)
    }
  }, [puedeListarCajasAbiertas, puedeVerAuditoria])

  useEffect(() => {
    setAperturaOpen(false)
    setCierreOpen(false)
    setMovimientoOpen(false)
    setAnularTarget(null)
    loadData()
  }, [loadData, branchId])

  const { isLoading, handleRefresh } = useRefresh(loadData, loading)

  const abrirApertura = useCallback(() => {
    if (!puedeAperturarCaja) return
    aperturaIdemRef.current = createIdempotencyKey()
    setAperturaOpen(true)
  }, [puedeAperturarCaja])

  const abrirMovimiento = useCallback(() => {
    movimientoIdemRef.current = createIdempotencyKey()
    setCierreOpen(false)
    setMovimientoOpen(true)
  }, [])

  const abrirCierre = useCallback(async () => {
    if (actionLockRef.current || !turnoActivo) return
    actionLockRef.current = true
    setLoadingOverlay({
      open: true,
      title: 'Cerrando Caja',
      message: 'Calculando montos y validando turno...'
    })
    try {
      const [resDetalle] = await Promise.all([
        cajaController.getTurnoDetalle(turnoActivo.id),
        new Promise((r) => setTimeout(r, 1000))
      ])
      if (resDetalle?.success && resDetalle.data) {
        setTurnoActivo(resDetalle.data)
        setVentasTurno(resDetalle.data.ventas || [])
      }
      cierreIdemRef.current = createIdempotencyKey()
      setMovimientoOpen(false)
      setCierreOpen(true)
    } finally {
      setLoadingOverlay({ open: false, title: '', message: '' })
      actionLockRef.current = false
    }
  }, [turnoActivo])

  const abrirModalAnular = useCallback((movimiento) => {
    if (!puedeAnularMovimiento) return
    anulacionIdemRef.current = createIdempotencyKey()
    setAnularTarget(movimiento)
    setMotivoAnulacion('')
  }, [puedeAnularMovimiento])

  const cerrarModalAnular = useCallback(() => {
    setAnularTarget(null)
  }, [])

  const handleSaveApertura = async (formData) => {
    if (actionLockRef.current) return
    actionLockRef.current = true
    setIsProcessing(true)
    setLoadingOverlay({
      open: true,
      title: 'Aperturando Caja',
      message: 'Registrando apertura de turno...'
    })
    try {
      const [res] = await Promise.all([
        cajaController.aperturarTurno(formData, aperturaIdemRef.current),
        new Promise((r) => setTimeout(r, 1000))
      ])
      if (res.success) {
        aperturaIdemRef.current = createIdempotencyKey()
        toast.success(res.message || 'Turno aperturado exitosamente')
        setAperturaOpen(false)
        await loadData()
      } else {
        toast.error(res.error || res.message || 'Error al aperturar turno')
      }
    } finally {
      setLoadingOverlay({ open: false, title: '', message: '' })
      setIsProcessing(false)
      actionLockRef.current = false
    }
  }

  const handleSaveCierre = async (formData) => {
    if (actionLockRef.current || !turnoActivo) return
    actionLockRef.current = true
    setIsProcessing(true)
    setLoadingOverlay({
      open: true,
      title: 'Cerrando Caja',
      message: 'Procesando cierre y generando comprobante...'
    })
    try {
      const [res] = await Promise.all([
        cajaController.cerrarTurno(turnoActivo.id, formData, cierreIdemRef.current),
        new Promise((r) => setTimeout(r, 1000))
      ])
      if (res.success) {
        cierreIdemRef.current = createIdempotencyKey()
        toast.success(res.message || 'Turno cerrado exitosamente')
        setLoadingOverlay({ open: false, title: '', message: '' })
        setCierreOpen(false)

        const infoEmpresa = {
          razon_social: user?.empresa_nombre || user?.active_acceso?.empresa_nombre || 'EMPRESA',
          ruc: user?.empresa_ruc || user?.active_acceso?.empresa_ruc || '',
          direccion: user?.sucursal_direccion || user?.active_acceso?.sucursal_nombre || ''
        }

        const totalesBase =
          Array.isArray(res.data?.totales) && res.data.totales.length > 0
            ? res.data.totales
            : formData.totales_cierre || turnoActivo.totales || []

        const totalesTicket = totalesBase.map((t) => {
          const mId = String(t.metodo_pago_id)
          const metodoInfo = metodosPago.find((mp) => String(mp.id) === mId)
          const turnoTot = Array.isArray(turnoActivo.totales)
            ? turnoActivo.totales.find((tt) => String(tt.metodo_pago_id) === mId)
            : null
          const esEfectivo = mId === '1' || mId === '01'
          const sistema =
            t.monto_sistema !== undefined
              ? Number(t.monto_sistema)
              : esEfectivo
                ? Number(turnoActivo.efectivo_total_en_caja ?? turnoTot?.monto_sistema ?? 0)
                : Number(turnoTot?.monto_sistema ?? 0)
          const declarado = Number(t.monto_declarado ?? 0)
          const diferencia = t.diferencia !== undefined ? Number(t.diferencia) : declarado - sistema

          return {
            ...t,
            metodo_pago_nombre:
              t.metodo_pago_nombre || turnoTot?.metodo_pago_nombre || metodoInfo?.nombre || `Método ${mId}`,
            monto_sistema: sistema,
            monto_declarado: declarado,
            diferencia
          }
        })

        imprimirTicketCierre(
          {
            ...turnoActivo,
            ...(res.data || {}),
            observacion: res.data?.observacion ?? formData.observacion_general ?? '',
            totales: totalesTicket
          },
          infoEmpresa
        )

        setShowReloadModal(true)
        await loadData()
      } else {
        toast.error(res.error || res.message || 'Error al cerrar turno')
      }
    } finally {
      setLoadingOverlay({ open: false, title: '', message: '' })
      setIsProcessing(false)
      actionLockRef.current = false
    }
  }

  const handleSaveMovimiento = async (formData) => {
    if (!turnoActivo) return
    setIsProcessing(true)
    try {
      const res = await cajaController.createMovimiento(turnoActivo.id, formData, movimientoIdemRef.current)
      if (res.success) {
        movimientoIdemRef.current = createIdempotencyKey()
        toast.success(res.message || 'Movimiento registrado')
        setMovimientoOpen(false)

        const infoEmpresa = {
          razon_social: user?.empresa_nombre || user?.active_acceso?.empresa_nombre || 'EMPRESA',
          ruc: user?.empresa_ruc || user?.active_acceso?.empresa_ruc || '',
          direccion: user?.sucursal_direccion || user?.active_acceso?.sucursal_nombre || '',
          identificador_caja: turnoActivo.identificador_caja
        }
        imprimirTicketMovimiento(res.data, infoEmpresa)

        await loadData()
      } else {
        toast.error(res.error || 'Error al registrar movimiento')
      }
    } finally {
      setIsProcessing(false)
    }
  }

  const handleConfirmAnular = async () => {
    if (!anularTarget) return
    if (!motivoAnulacion.trim()) {
      toast.error('Motivo requerido', 'Ingrese el motivo de anulación del movimiento.')
      return
    }
    setAnulando(true)
    try {
      const res = await cajaController.anularMovimiento(
        anularTarget.id,
        { motivo: motivoAnulacion.trim() },
        anulacionIdemRef.current
      )
      if (res.success) {
        anulacionIdemRef.current = createIdempotencyKey()
        toast.success('Movimiento anulado', 'El saldo en gaveta fue actualizado y auditado.')
        setAnularTarget(null)
        setMotivoAnulacion('')
        await loadData()
      } else {
        toast.error('No se pudo anular', res.error || 'Error al anular movimiento')
      }
    } finally {
      setAnulando(false)
    }
  }

  const puedeVerTotalesEfectivo = turnoActivo?.puede_ver_totales_cierre ?? puedeVerTotales

  const totalEfectivoSistema = useMemo(() => {
    if (!turnoActivo || !puedeVerTotalesEfectivo) return 0
    if (turnoActivo.efectivo_total_en_caja !== undefined && turnoActivo.efectivo_total_en_caja !== null) {
      return Number(turnoActivo.efectivo_total_en_caja || 0)
    }
    if (!Array.isArray(turnoActivo.totales)) return 0
    const totEfectivo = turnoActivo.totales.find(
      (t) => String(t.metodo_pago_id) === '1' || String(t.metodo_pago_id) === '01'
    )
    return totEfectivo ? Number(totEfectivo.monto_apertura || 0) + Number(totEfectivo.monto_sistema || 0) : 0
  }, [turnoActivo, puedeVerTotalesEfectivo])

  const totalVentasMonto = useMemo(() => {
    return ventasTurno
      .filter((v) => String(v.estado || '').toUpperCase() !== 'ANULADO')
      .reduce((acc, v) => acc + Number(v.total_venta || 0), 0)
  }, [ventasTurno])

  return {
    user,
    puedeVerTotales: puedeVerTotalesEfectivo,
    puedeAperturarCaja,
    puedeListarCajasAbiertas,
    puedeAnularMovimiento,
    puedeVerAuditoria,
    canEditar,
    turnoActivo,
    cajasConfiguradas,
    cajasAbiertasOtros,
    metodosPago,
    movimientosTurno,
    ventasTurno,
    auditoriaTurno,
    isLoading,
    handleRefresh,
    activeTab,
    setActiveTab,
    isAperturaOpen,
    setAperturaOpen,
    isCierreOpen,
    setCierreOpen,
    isMovimientoOpen,
    setMovimientoOpen,
    isProcessing,
    loadingOverlay,
    showReloadModal,
    setShowReloadModal,
    anularTarget,
    motivoAnulacion,
    setMotivoAnulacion,
    anulando,
    abrirApertura,
    abrirMovimiento,
    abrirCierre,
    abrirModalAnular,
    cerrarModalAnular,
    expandedMovimientoId,
    arqueosMap,
    loadingArqueoId,
    toggleVerArqueo,
    handleSaveApertura,
    handleSaveCierre,
    handleSaveMovimiento,
    handleConfirmAnular,
    totalEfectivoSistema,
    totalVentasMonto
  }
}
