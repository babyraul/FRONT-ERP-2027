import { useEffect, useState, useCallback, useMemo, useRef } from 'react'
import { useRefresh } from '../../../hooks/useRefresh.js'
import { usePermission } from '../../../hooks/usePermission.js'
import { getTodayStr, toDateStr } from '../../../components/ui/dateRangeUtils.js'
import { cajaChicaController, createIdempotencyKey } from '../controllers/cajaChicaController.js'
import { imprimirHojaRendicion } from '../utils/rendicionPrint.js'
import { exportSheetsToExcel } from '../../../utils/exportExcel.js'
import { toast } from '../../../utils/toast.js'
import { formatearFechaHora } from '../../../utils/Operaciones.js'

const getInicioMesStr = () => {
  const hoy = new Date()
  return toDateStr(new Date(hoy.getFullYear(), hoy.getMonth(), 1))
}

export const TIPOS_REVISABLES = new Set(['EGRESO', 'INGRESO', 'REEMBOLSO', 'DEVOLUCION'])

export function useCajaChica() {
  const { hasPermission, user } = usePermission()
  const canAdmin = hasPermission('caja_chica.administrar')
  const canEditar = hasPermission('caja_chica.editar')
  const canAperturar = hasPermission('caja_chica.aperturar')
  const canGastar = hasPermission('caja_chica.gastar')
  const canReembolsar = hasPermission('caja_chica.reembolsar')
  const canCerrar = hasPermission('caja_chica.cerrar')
  const canAnular = hasPermission('caja_chica.anular')
  const canVerTotales = hasPermission('caja_chica.ver_totales_cierre') || canAdmin
  const canAutoAprobarRevision = hasPermission('caja_chica.autoaprobar_revision') || canAdmin
  const canEnviarCompras = hasPermission('listcompras.crear')

  const [tab, setTab] = useState('movimientos')
  const [cajasOperativas, setCajasOperativas] = useState([])
  const [auditoria, setAuditoria] = useState([])
  const [detalle, setDetalle] = useState(null)
  const [loading, setLoading] = useState(false)

  const [fechaInicio, setFechaInicio] = useState(getInicioMesStr)
  const [fechaFin, setFechaFin] = useState(getTodayStr)
  const [isAperturando, setIsAperturando] = useState(false)
  const [cajaAperturaId, setCajaAperturaId] = useState('')

  const [movModalModo, setMovModalModo] = useState(null)
  const [isCierreOpen, setIsCierreOpen] = useState(false)
  const [isValeOpen, setIsValeOpen] = useState(false)
  const [rendirValeTarget, setRendirValeTarget] = useState(null)
  const [anularValeTarget, setAnularValeTarget] = useState(null)
  const [anularTarget, setAnularTarget] = useState(null)
  const [motivoAnulacion, setMotivoAnulacion] = useState('')
  const [anulando, setAnulando] = useState(false)

  const [revisionTarget, setRevisionTarget] = useState(null)
  const [estadoRevision, setEstadoRevision] = useState('REVISADO')
  const [notaRevision, setNotaRevision] = useState('')
  const [revisando, setRevisando] = useState(false)
  const [sustentoTarget, setSustentoTarget] = useState(null)
  const [enviarComprasTarget, setEnviarComprasTarget] = useState(null)
  const [enviandoCompras, setEnviandoCompras] = useState(false)
  const [exportando, setExportando] = useState(false)

  const requestIdRef = useRef(0)
  const aperturarIdemRef = useRef(createIdempotencyKey())
  const anularIdemRef = useRef(createIdempotencyKey())
  const revisionIdemRef = useRef(createIdempotencyKey())
  const enviarComprasIdemRef = useRef(createIdempotencyKey())

  const loadData = useCallback(async () => {
    const reqId = ++requestIdRef.current
    setLoading(true)
    try {
      const resCajas = await cajaChicaController.listarCajas({ solo_operativas: true })
      if (reqId !== requestIdRef.current) return

      const cajasList = resCajas.success ? resCajas.data || [] : []
      if (resCajas.success) setCajasOperativas(cajasList)

      const cajaAbierta = cajasList.find((c) => Boolean(c.sesion_abierta))
      const sesionIdActiva = cajaAbierta?.sesion_abierta?.id || null

      const [resAud, resDet] = await Promise.all([
        cajaChicaController.listarAuditoria({
          caja_chica_id: cajaAbierta?.id || undefined,
          fecha_desde: fechaInicio || undefined,
          fecha_hasta: fechaFin || undefined
        }),
        sesionIdActiva
          ? cajaChicaController.obtenerDetalleSesion(sesionIdActiva)
          : Promise.resolve({ success: false, data: null })
      ])
      if (reqId !== requestIdRef.current) return

      if (resAud.success) setAuditoria(resAud.data || [])
      if (sesionIdActiva && resDet.success) setDetalle(resDet.data)
      else setDetalle(null)
    } finally {
      if (reqId === requestIdRef.current) setLoading(false)
    }
  }, [fechaInicio, fechaFin])

  useEffect(() => {
    loadData()
  }, [loadData])

  const { isLoading, handleRefresh } = useRefresh(loadData, loading)

  useEffect(() => {
    if (cajasOperativas.length > 0 && !cajasOperativas.some((c) => c.id === cajaAperturaId)) {
      setCajaAperturaId(cajasOperativas[0].id)
    }
  }, [cajasOperativas, cajaAperturaId])

  useEffect(() => {
    aperturarIdemRef.current = createIdempotencyKey()
  }, [cajaAperturaId])

  const cajaActiva = useMemo(
    () => cajasOperativas.find((c) => Boolean(c.sesion_abierta)) || null,
    [cajasOperativas]
  )
  const sesionActivaId = useMemo(
    () => cajaActiva?.sesion_abierta?.id || null,
    [cajaActiva]
  )
  const sesion = detalle?.sesion || cajaActiva?.sesion_abierta || null
  const tieneSesionAbierta = Boolean(sesionActivaId)
  const hayFormularioAbierto = Boolean(movModalModo || isCierreOpen || isValeOpen || rendirValeTarget)

  const abrirFormulario = useCallback((tipo, payload = null) => {
    setMovModalModo(null)
    setIsCierreOpen(false)
    setIsValeOpen(false)
    setRendirValeTarget(null)
    if (tipo === 'EGRESO' || tipo === 'INGRESO') setMovModalModo(tipo)
    else if (tipo === 'CIERRE') setIsCierreOpen(true)
    else if (tipo === 'VALE') setIsValeOpen(true)
    else if (tipo === 'RENDIR_VALE') setRendirValeTarget(payload)
  }, [])

  const abrirModalAnularMovimiento = useCallback((movimiento) => {
    anularIdemRef.current = createIdempotencyKey()
    setAnularTarget(movimiento)
    setAnularValeTarget(null)
    setMotivoAnulacion('')
  }, [])

  const abrirModalAnularVale = useCallback((vale) => {
    anularIdemRef.current = createIdempotencyKey()
    setAnularValeTarget(vale)
    setAnularTarget(null)
    setMotivoAnulacion('')
  }, [])

  const cerrarModalAnular = useCallback(() => {
    setAnularTarget(null)
    setAnularValeTarget(null)
  }, [])

  const abrirModalEnviarCompras = useCallback((movimiento) => {
    enviarComprasIdemRef.current = createIdempotencyKey()
    setEnviarComprasTarget(movimiento)
  }, [])

  const cajaParaAperturar = useMemo(
    () => cajasOperativas.find((c) => c.id === cajaAperturaId) || cajasOperativas[0] || null,
    [cajasOperativas, cajaAperturaId]
  )

  const cajaAperturaOptions = useMemo(
    () =>
      cajasOperativas.map((c) => ({
        value: c.id,
        label: `${c.identificador_caja} · ${c.nombre}`,
        sublabel:
          canVerTotales && c.monto_actual !== null
            ? `Saldo: ${c.moneda_id === 'USD' ? 'US$' : 'S/'} ${Number(c.monto_actual || 0).toFixed(2)}`
            : 'Saldo: ••••••'
      })),
    [cajasOperativas, canVerTotales]
  )

  const movimientos = detalle?.movimientos || []
  const vales = useMemo(() => detalle?.vales || [], [detalle?.vales])
  const arqueos = detalle?.arqueos || []
  const totales = detalle?.totales || []
  const saldosPorMetodo = detalle?.saldos_por_metodo || cajaActiva?.saldos_por_metodo || []
  const efectivoDisponible = detalle?.efectivo_disponible ?? null
  const valesPendientes = Number(detalle?.monto_vales_pendientes || 0)
  const valesPendientesCount = useMemo(
    () => vales.filter((v) => v.estado === 'ENTREGADO').length,
    [vales]
  )
  const puedeVerTotalesEfectivo = detalle?.puede_ver_totales_cierre ?? canVerTotales
  const monedaCaja = String(cajaActiva?.moneda_id || 'PEN').toUpperCase()
  const simboloMoneda = monedaCaja === 'USD' ? 'US$' : 'S/'
  const otrosIngresos = Number(sesion?.monto_otros_ingresos || 0)
  const saldoActual = sesion
    ? sesion.monto_sistema !== null && sesion.monto_sistema !== undefined
      ? Number(sesion.monto_sistema)
      : Number(sesion.monto_inicial || 0) +
      Number(sesion.monto_reembolsado || 0) +
      otrosIngresos -
      Number(sesion.monto_gastado || 0)
    : 0
  const saldoDisponibleReal = Math.max(0, saldoActual - valesPendientes)

  const handleAperturar = async (caja) => {
    if (!caja || isAperturando) return
    setIsAperturando(true)
    try {
      const res = await cajaChicaController.aperturarSesion(
        caja.id,
        { observacion: 'Apertura operativa de sesión' },
        aperturarIdemRef.current
      )
      if (res.success) {
        aperturarIdemRef.current = createIdempotencyKey()
        toast.success('Sesión aperturada', `Se abrió sesión para ${caja.nombre}.`)
        await loadData()
      } else {
        toast.error('No se pudo aperturar', res.message)
      }
    } finally {
      setIsAperturando(false)
    }
  }

  const handleConfirmAnular = async () => {
    if (!motivoAnulacion.trim()) {
      toast.error('Motivo requerido', 'Ingrese el motivo de anulación.')
      return
    }
    setAnulando(true)
    try {
      const res = anularValeTarget
        ? await cajaChicaController.anularVale(
          anularValeTarget.id,
          { motivo: motivoAnulacion.trim() },
          anularIdemRef.current
        )
        : await cajaChicaController.anularMovimiento(
          anularTarget.id,
          { motivo: motivoAnulacion.trim() },
          anularIdemRef.current
        )
      if (res.success) {
        anularIdemRef.current = createIdempotencyKey()
        toast.success('Anulación completada', 'Los saldos fueron actualizados.')
        setAnularTarget(null)
        setAnularValeTarget(null)
        setMotivoAnulacion('')
        await loadData()
      } else {
        toast.error('Error al anular', res.message)
      }
    } finally {
      setAnulando(false)
    }
  }

  const getRevisionOptionsForMov = useCallback(
    (m) => {
      if (!m || m.estado === 'ANULADO' || !TIPOS_REVISABLES.has(m.tipo_movimiento)) return []
      const rev = m.estado_revision || 'PENDIENTE_REVISION'
      if (rev === 'REVISADO') {
        if (canAdmin && !m.compra_id && !m.comprobante_id) {
          return [{ value: 'OBSERVADO', label: 'OBSERVADO (Reabrir con motivo)' }]
        }
        return []
      }
      const esPropio = Boolean(user?.id && m.usuario_id === user.id && !canAutoAprobarRevision)
      return [
        ...(!esPropio ? [{ value: 'REVISADO', label: 'REVISADO (Conforme)' }] : []),
        { value: 'OBSERVADO', label: 'OBSERVADO (Con nota)' }
      ]
    },
    [canAdmin, canAutoAprobarRevision, user?.id]
  )

  const abrirModalRevision = useCallback(
    (m) => {
      const opts = getRevisionOptionsForMov(m)
      if (opts.length === 0) return
      revisionIdemRef.current = createIdempotencyKey()
      setRevisionTarget(m)
      setEstadoRevision(opts[0].value)
      setNotaRevision(m.nota_revision || '')
    },
    [getRevisionOptionsForMov]
  )

  const handleGuardarRevision = async () => {
    if (!revisionTarget) return
    if (estadoRevision === 'OBSERVADO' && !notaRevision.trim()) {
      toast.error('Nota requerida', 'Ingrese la nota de observación.')
      return
    }
    if (revisionTarget.estado_revision === 'OBSERVADO' && estadoRevision === 'REVISADO' && !notaRevision.trim()) {
      toast.error('Subsanación requerida', 'Ingrese la nota de subsanación para aprobar un movimiento observado.')
      return
    }
    setRevisando(true)
    try {
      const res = await cajaChicaController.revisarMovimiento(
        revisionTarget.id,
        {
          estado_revision: estadoRevision,
          nota_revision: notaRevision.trim() || null
        },
        revisionIdemRef.current
      )
      if (res.success) {
        revisionIdemRef.current = createIdempotencyKey()
        toast.success('Revisión actualizada', `Marcado como ${estadoRevision}.`)
        setRevisionTarget(null)
        await loadData()
      } else {
        toast.error('Error al revisar', res.message)
      }
    } finally {
      setRevisando(false)
    }
  }

  const confirmarEnviarCompras = useCallback(async () => {
    if (!enviarComprasTarget) return
    setEnviandoCompras(true)
    try {
      const res = await cajaChicaController.enviarACompras(enviarComprasTarget.id, enviarComprasIdemRef.current)
      if (res.success) {
        enviarComprasIdemRef.current = createIdempotencyKey()
        toast.success('Enviado a Compras', 'Se generó el registro en Compras sin duplicar egreso de caja.')
        setEnviarComprasTarget(null)
        await loadData()
      } else {
        toast.error('No se pudo enviar a Compras', res.message)
      }
    } finally {
      setEnviandoCompras(false)
    }
  }, [enviarComprasTarget, loadData])

  const handleImprimirRendicion = useCallback(async (formato = 'A4', targetSesionId = sesionActivaId) => {
    if (!targetSesionId) return
    const res = await cajaChicaController.obtenerHojaRendicion(targetSesionId)
    if (!res.success || !res.data) {
      toast.error('Error al generar rendición', res.message)
      return
    }
    imprimirHojaRendicion(res.data, formato)
  }, [sesionActivaId])

  const handleExportExcel = async () => {
    setExportando(true)
    try {
      const resAud = await cajaChicaController.listarAuditoria({
        caja_chica_id: cajaActiva?.id || undefined,
        fecha_desde: fechaInicio || undefined,
        fecha_hasta: fechaFin || undefined,
        limit: 1000
      })
      const audLista = resAud.success && Array.isArray(resAud.data) ? resAud.data : auditoria

      const audRows = audLista.map((a) => {
        const oculto = !puedeVerTotalesEfectivo && a.sesion_estado === 'ABIERTA'
        const saldoAntNull = a.saldo_anterior === null || a.saldo_anterior === undefined || oculto
        const saldoNuevoNull = a.saldo_nuevo === null || a.saldo_nuevo === undefined || oculto
        const variacion =
          !saldoAntNull && !saldoNuevoNull && a.accion !== 'APERTURA_SESION'
            ? Number((Number(a.saldo_nuevo) - Number(a.saldo_anterior)).toFixed(2))
            : Number(Number(a.monto_afectado || 0).toFixed(2))
        const docTxt =
          a.mov_serie && a.mov_correlativo
            ? `${a.mov_tipo_comprobante_id || ''} ${a.mov_serie}-${a.mov_correlativo}`.trim()
            : a.metadata?.correlativo || '-'
        const metFallback = a.metadata?.metodo_pago_id
          ? ['1', '01'].includes(String(a.metadata.metodo_pago_id))
            ? 'EFECTIVO'
            : a.metadata.metodo_pago_id
          : '-'

        return {
          'Fecha y Hora': formatearFechaHora(a.created_at),
          'Caja Chica': [a.identificador_caja || cajaActiva?.identificador_caja, a.caja_nombre || cajaActiva?.nombre]
            .filter(Boolean)
            .join(' · ') || '-',
          Moneda: String(a.moneda_id || monedaCaja).toUpperCase(),
          Acción: a.accion,
          Usuario: a.usuario_nombre || '-',
          'Método Pago': a.mov_metodo_pago_nombre || metFallback,
          'Origen / Banco': [a.mov_origen_reposicion || a.metadata?.origen_reposicion, a.mov_banco_nombre]
            .filter(Boolean)
            .join(' · ') || '-',
          'N° Operación': a.mov_numero_operacion || a.metadata?.numero_operacion || '-',
          Categoría: a.mov_categoria_nombre || '-',
          'Área / Destino': a.mov_area_destino || '-',
          'Fecha Doc.': a.mov_fecha_comprobante || '-',
          'Documento / Vale': docTxt,
          RUC: a.mov_proveedor_ruc || a.metadata?.proveedor_ruc || '-',
          'Proveedor / Beneficiario': a.mov_proveedor_nombre || a.metadata?.beneficiario_nombre || '-',
          'Concepto / Motivo': a.motivo || '-',
          Subtotal: a.mov_subtotal !== null && a.mov_subtotal !== undefined ? Number(Number(a.mov_subtotal).toFixed(2)) : 0,
          IGV: a.mov_igv !== null && a.mov_igv !== undefined ? Number(Number(a.mov_igv).toFixed(2)) : 0,
          'Saldo Anterior': saldoAntNull ? 'RESERVADO' : Number(Number(a.saldo_anterior || 0).toFixed(2)),
          'Variación / Operado': variacion,
          'Saldo Nuevo': saldoNuevoNull ? 'RESERVADO' : Number(Number(a.saldo_nuevo || 0).toFixed(2)),
          'Estado Ant.': a.estado_anterior || '-',
          'Estado Nuevo': a.estado_nuevo || a.mov_estado || '-',
          Revisión: a.mov_estado_revision || '-',
          'Nota Revisión': a.mov_nota_revision || '-',
          'Sustento Adjunto': a.mov_tiene_sustento ? 'Sí' : 'No',
          Observación: a.mov_observacion || '-',
          'IP Origen': a.ip_origen || '-'
        }
      })

      const resumenRows = [
        { Concepto: 'Caja Chica', Detalle: `${cajaActiva?.identificador_caja || ''} · ${cajaActiva?.nombre || '-'}`.trim() },
        { Concepto: 'Moneda', Detalle: monedaCaja },
        { Concepto: 'Fondo Fijo', Detalle: Number(cajaActiva?.monto_fondo_fijo || 0).toFixed(2) },
        {
          Concepto: 'Saldo Inicial Sesión',
          Detalle: puedeVerTotalesEfectivo && sesion?.monto_inicial !== null ? Number(sesion?.monto_inicial || 0).toFixed(2) : 'RESERVADO'
        },
        {
          Concepto: 'Reposiciones (REEMBOLSO)',
          Detalle: puedeVerTotalesEfectivo ? Number(sesion?.monto_reembolsado || 0).toFixed(2) : 'RESERVADO'
        },
        {
          Concepto: 'Otros Ingresos / Devoluciones',
          Detalle: puedeVerTotalesEfectivo ? otrosIngresos.toFixed(2) : 'RESERVADO'
        },
        { Concepto: 'Total Egresos', Detalle: Number(sesion?.monto_gastado || 0).toFixed(2) },
        { Concepto: 'Vales Por Rendir', Detalle: valesPendientes.toFixed(2) },
        {
          Concepto: 'Saldo Nuevo / Disponible Actual',
          Detalle: puedeVerTotalesEfectivo ? saldoDisponibleReal.toFixed(2) : 'RESERVADO'
        },
        ...saldosPorMetodo.map((s) => ({
          Concepto: `Sub-saldo · ${s.metodo_nombre}`,
          Detalle:
            puedeVerTotalesEfectivo && s.saldo_actual !== null
              ? Number(s.saldo_actual || 0).toFixed(2)
              : 'RESERVADO'
        }))
      ]

      exportSheetsToExcel(
        [
          { sheetName: 'Auditoria_Saldos', data: audRows },
          { sheetName: 'Resumen_y_SubSaldos', data: resumenRows }
        ],
        `Auditoria_CajaChica_${cajaActiva?.identificador_caja || 'General'}_${getTodayStr()}`
      )
      toast.success('Exportación completada', `Se exportaron ${audRows.length} registros de auditoría con saldo nuevo.`)
    } finally {
      setExportando(false)
    }
  }

  return {
    user,
    canAdmin,
    canEditar,
    canAperturar,
    canGastar,
    canReembolsar,
    canCerrar,
    canAnular,
    canVerTotales,
    canAutoAprobarRevision,
    canEnviarCompras,
    tab,
    setTab,
    cajasOperativas,
    auditoria,
    isLoading,
    handleRefresh,
    loadData,
    fechaInicio,
    setFechaInicio,
    fechaFin,
    setFechaFin,
    isAperturando,
    cajaAperturaId,
    setCajaAperturaId,
    movModalModo,
    setMovModalModo,
    isCierreOpen,
    setIsCierreOpen,
    isValeOpen,
    setIsValeOpen,
    rendirValeTarget,
    setRendirValeTarget,
    anularValeTarget,
    anularTarget,
    motivoAnulacion,
    setMotivoAnulacion,
    anulando,
    revisionTarget,
    setRevisionTarget,
    estadoRevision,
    setEstadoRevision,
    notaRevision,
    setNotaRevision,
    revisando,
    sustentoTarget,
    setSustentoTarget,
    enviarComprasTarget,
    setEnviarComprasTarget,
    enviandoCompras,
    exportando,
    cajaActiva,
    sesionActivaId,
    sesion,
    tieneSesionAbierta,
    hayFormularioAbierto,
    abrirFormulario,
    abrirModalAnularMovimiento,
    abrirModalAnularVale,
    cerrarModalAnular,
    abrirModalRevision,
    abrirModalEnviarCompras,
    cajaParaAperturar,
    cajaAperturaOptions,
    movimientos,
    vales,
    arqueos,
    totales,
    saldosPorMetodo,
    efectivoDisponible,
    valesPendientes,
    valesPendientesCount,
    puedeVerTotalesEfectivo,
    monedaCaja,
    simboloMoneda,
    otrosIngresos,
    saldoActual,
    saldoDisponibleReal,
    handleAperturar,
    handleConfirmAnular,
    getRevisionOptionsForMov,
    handleGuardarRevision,
    confirmarEnviarCompras,
    handleImprimirRendicion,
    handleExportExcel
  }
}
