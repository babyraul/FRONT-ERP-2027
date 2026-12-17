import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { sireController } from '../controllers/sireController.js'
import { getCurrentPeriodoMMAAAA, mmAAAAtoAAAAMM } from '../utils/sireHelpers.js'
import { useRefresh } from '../../../hooks/useRefresh.js'
import { toast } from '../../../utils/toast.js'

const TERMINAL_JOB_STATES = new Set(['COMPLETADO', 'ERROR'])

export function useComprasSire() {
  const [periodoMMAAAA, setPeriodoMMAAAA] = useState(getCurrentPeriodoMMAAAA)
  const [estadoFiltro, setEstadoFiltro] = useState('TODOS')
  const [tipoComprobante, setTipoComprobante] = useState('')
  const [moneda, setMoneda] = useState('')
  const [busqueda, setBusqueda] = useState('')

  const [documentos, setDocumentos] = useState([])
  const [sireUltimoSync, setSireUltimoSync] = useState(null)
  const [loadingRaw, setLoadingRaw] = useState(false)
  const [downloadingId, setDownloadingId] = useState(null)

  // Modales y Sync Job
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false)
  const [isImportModalOpen, setIsImportModalOpen] = useState(false)
  const [syncJobId, setSyncJobId] = useState(null)
  const [syncJob, setSyncJob] = useState(null)
  const [syncError, setSyncError] = useState(null)

  const pollingRef = useRef(null)

  const periodoAAAAMM = useMemo(() => mmAAAAtoAAAAMM(periodoMMAAAA), [periodoMMAAAA])

  const fetchDocumentos = useCallback(async () => {
    if (!periodoAAAAMM) return
    setLoadingRaw(true)
    try {
      const res = await sireController.listar({
        periodo: periodoAAAAMM,
        estado: estadoFiltro,
      })
      if (res.success) {
        setDocumentos(res.data || [])
        setSireUltimoSync(res.sire_ultimo_sync || null)
      } else {
        toast.error('Error SIRE', res.message)
      }
    } finally {
      setLoadingRaw(false)
    }
  }, [periodoAAAAMM, estadoFiltro])

  const { isLoading, handleRefresh } = useRefresh(fetchDocumentos, loadingRaw)

  useEffect(() => {
    fetchDocumentos()
  }, [fetchDocumentos])

  const stopPolling = useCallback(() => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current)
      pollingRef.current = null
    }
  }, [])

  // Polling de job cada 3 segundos mientras el modal esté abierto y el job no sea terminal
  useEffect(() => {
    if (!isSyncModalOpen || !syncJobId) {
      stopPolling()
      return undefined
    }

    const pollOnce = async () => {
      const res = await sireController.obtenerSyncJob(syncJobId)
      if (!res.success) {
        setSyncError(res.message)
        stopPolling()
        return
      }
      const job = res.data
      setSyncJob(job)

      if (job && TERMINAL_JOB_STATES.has(job.estado)) {
        stopPolling()
        if (job.estado === 'COMPLETADO') {
          toast.success('SIRE sincronizado', `Se procesaron ${job.total_descargados || 0} comprobantes.`)
          fetchDocumentos()
        } else if (job.estado === 'ERROR') {
          setSyncError(job.error_mensaje || 'Error en la sincronización con SUNAT')
        }
      }
    }

    pollOnce()
    pollingRef.current = setInterval(pollOnce, 3000)

    return () => {
      stopPolling()
    }
  }, [isSyncModalOpen, syncJobId, stopPolling, fetchDocumentos])

  const iniciarSyncSunat = useCallback(async () => {
    if (!periodoAAAAMM) {
      toast.warning('Período inválido', 'Ingrese un período válido en formato MM/AAAA.')
      return
    }
    setSyncJob(null)
    setSyncError(null)
    setSyncJobId(null)
    setIsSyncModalOpen(true)

    const res = await sireController.sunatDescargar({ periodo: periodoAAAAMM })
    if (!res.success) {
      setSyncError(res.message)
      return
    }
    setSyncJobId(res.jobId)
    setSyncJob({ id: res.jobId, estado: res.estado || 'EN_COLA', periodo: periodoAAAAMM })
  }, [periodoAAAAMM])

  const cerrarSyncModal = useCallback(() => {
    stopPolling()
    setIsSyncModalOpen(false)
    setSyncJobId(null)
    setSyncJob(null)
    setSyncError(null)
  }, [stopPolling])

  const descargarArchivosFila = useCallback(
    async (id) => {
      if (!id || downloadingId) return
      setDownloadingId(id)
      try {
        const res = await sireController.descargarArchivos({ id })
        if (res.success) {
          if (res.descargado) {
            toast.success('Archivos descargados', 'PDF y/o XML listos para abrir o convertir.')
          } else {
            toast.warning(
              'Sin archivos nuevos en SUNAT',
              'SUNAT SOL no devolvió archivos descargables para este comprobante.'
            )
          }
          await fetchDocumentos()
        } else {
          toast.error('Error al traer archivos', res.message)
        }
      } finally {
        setDownloadingId(null)
      }
    },
    [downloadingId, fetchDocumentos]
  )

  const abrirArchivoFila = useCallback(async (doc, tipo = 'pdf') => {
    if (!doc?.id) return
    const res = await sireController.obtenerArchivoBlob({ id: doc.id, tipo })
    if (!res.success || !res.blob) {
      toast.error(`Error al abrir ${tipo.toUpperCase()}`, res.message)
      return
    }
    const url = URL.createObjectURL(res.blob)
    if (tipo === 'pdf') {
      window.open(url, '_blank', 'noopener,noreferrer')
      setTimeout(() => URL.revokeObjectURL(url), 60000)
    } else {
      const a = document.createElement('a')
      a.href = url
      a.download = `${doc.proveedor_ruc || 'COMPROBANTE'}-${doc.serie || ''}-${doc.correlativo || ''}.xml`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    }
  }, [])

  // Filtros locales en memoria protegidos con ?.
  const filteredDocs = useMemo(() => {
    const q = String(busqueda || '').trim().toLowerCase()
    return (documentos || []).filter((doc) => {
      if (tipoComprobante && String(doc?.tipo_comprobante || '').padStart(2, '0') !== tipoComprobante) {
        return false
      }
      if (moneda && String(doc?.moneda || 'PEN').toUpperCase() !== moneda) {
        return false
      }
      if (q) {
        const ruc = String(doc?.proveedor_ruc || '').toLowerCase()
        const nombre = String(doc?.proveedor_nombre || '').toLowerCase()
        const serie = String(doc?.serie || '').toLowerCase()
        const corr = String(doc?.correlativo || '').toLowerCase()
        const num = `${serie}-${corr}`
        if (!ruc.includes(q) && !nombre.includes(q) && !serie.includes(q) && !corr.includes(q) && !num.includes(q)) {
          return false
        }
      }
      return true
    })
  }, [documentos, tipoComprobante, moneda, busqueda])

  // KPIs calculados sobre documentos cargados
  const kpis = useMemo(() => {
    const list = filteredDocs || []
    const total = list.length
    const conciliados = list.filter((d) => d?.estado_reconciliacion === 'CONCILIADO').length
    const pendientes = total - conciliados
    const porcentaje = total > 0 ? Math.round((conciliados / total) * 100) : 0

    const sumByCurrency = (field) =>
      list.reduce(
        (acc, d) => {
          const cur = String(d?.moneda || 'PEN').toUpperCase() === 'USD' ? 'USD' : 'PEN'
          acc[cur] += Number(d?.[field] || 0)
          return acc
        },
        { PEN: 0, USD: 0 }
      )

    return {
      total,
      conciliados,
      pendientes,
      porcentaje,
      montoTotal: sumByCurrency('monto_total'),
      montoNeto: sumByCurrency('monto_neto'),
      montoIgv: sumByCurrency('monto_igv'),
    }
  }, [filteredDocs])

  return {
    periodoMMAAAA,
    setPeriodoMMAAAA,
    periodoAAAAMM,
    estadoFiltro,
    setEstadoFiltro,
    tipoComprobante,
    setTipoComprobante,
    moneda,
    setMoneda,
    busqueda,
    setBusqueda,
    documentos,
    filteredDocs,
    sireUltimoSync,
    isLoading,
    handleRefresh,
    fetchDocumentos,
    downloadingId,
    descargarArchivosFila,
    abrirArchivoFila,
    kpis,
    isSyncModalOpen,
    syncJob,
    syncError,
    iniciarSyncSunat,
    cerrarSyncModal,
    isImportModalOpen,
    setIsImportModalOpen,
  }
}
