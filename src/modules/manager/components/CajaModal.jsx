import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import { cajaController } from '../controllers/caja.js'
import { sucursalController } from '../controllers/sucursal.js'
import { useAuthStore } from '../../../store/useAuthStore.js'
import { toast } from '../../../utils/toast.js'

const TIPO_CAJA_OPTIONS = [
  { value: 'ADMINISTRATIVA', label: 'Administrativa' },
  { value: 'PUNTO_VENTA', label: 'Punto de Venta' },
  { value: 'VIRTUAL', label: 'Virtual' }
]

const PREFIJO_SERIE_POR_COMPROBANTE = {
  '01': 'F',
  '03': 'B',
  '07': 'F',
  '08': 'B',
  '09': 'T',
  '31': 'V'
}

function validarPrefijoLocal(tipoComprobanteId, serie) {
  const serieNorm = String(serie || '').trim().toUpperCase()
  const tipoNorm = String(tipoComprobanteId || '').trim().toUpperCase()
  const prefijo = PREFIJO_SERIE_POR_COMPROBANTE[tipoNorm] || null

  if (prefijo && serieNorm && !serieNorm.startsWith(prefijo)) {
    return {
      valido: false,
      prefijo,
      mensaje: `Debe iniciar con "${prefijo}" (ej. ${prefijo}001)`
    }
  }

  return { valido: true, prefijo, mensaje: '' }
}

export default function CajaModal({ isOpen, onClose, caja, onSave, variant = 'modal' }) {
  const [loading, setLoading] = useState(false)
  const [documentos, setDocumentos] = useState([])
  const [usuarios, setUsuarios] = useState([])
  const [loadingUsers, setLoadingUsers] = useState(false)
  const [sucursales, setSucursales] = useState([])
  const [loadingSucursales, setLoadingSucursales] = useState(false)
  const [serieStatus, setSerieStatus] = useState({})
  const debounceTimersRef = useRef({})
  const requestSeqRef = useRef({})
  
  const [formData, setFormData] = useState({
    branch_id: '',
    identificador_caja: '',
    nombre: '',
    tipo_caja: 'ADMINISTRATIVA',
    usuario_id: '',
    activo: true
  })

  const { user } = useAuthStore()
  const activeBranchId = user?.active_acceso?.branch_id || ''
  const esSuperAdmin = Boolean(user?.es_super_admin)

  useEffect(() => {
    if (caja) {
      setFormData({
        branch_id: caja.branch_id || activeBranchId,
        identificador_caja: caja.identificador_caja || '',
        nombre: caja.nombre || '',
        tipo_caja: caja.tipo_caja || 'ADMINISTRATIVA',
        usuario_id: caja.usuario_id || '',
        activo: caja.activo ?? true
      })
    } else {
      setFormData({
        branch_id: activeBranchId,
        identificador_caja: '',
        nombre: '',
        tipo_caja: 'ADMINISTRATIVA',
        usuario_id: '',
        activo: true
      })
    }
  }, [caja, isOpen, activeBranchId])

  useEffect(() => {
    const fetchData = async () => {
      setLoadingUsers(true)
      setLoadingSucursales(true)
      try {
        const [resDocs, resUsers, resSuc] = await Promise.all([
          cajaController.getTiposComprobante(),
          cajaController.getUsuarios(),
          sucursalController.getAll()
        ])

        if (resDocs.success && resDocs.data.length > 0) {
          setDocumentos(resDocs.data.map(t => ({
            ...t,
            habilitado: caja ? caja.tipo_comprobante_id === t.id : false,
            serie: caja && caja.tipo_comprobante_id === t.id ? caja.serie : '',
            correlativo: caja && caja.tipo_comprobante_id === t.id ? caja.correlativo : 0
          })))
        }

        if (resUsers.success && Array.isArray(resUsers.data)) {
          setUsuarios(resUsers.data)
        }

        if (resSuc.success && Array.isArray(resSuc.data)) {
          const activas = resSuc.data.filter(s => s.activo !== false || (caja && s.id === caja.branch_id))
          setSucursales(activas)
          if (!caja && !activeBranchId && activas.length === 1) {
            setFormData(prev => (prev.branch_id ? prev : { ...prev, branch_id: activas[0].id }))
          }
        }
      } finally {
        setLoadingUsers(false)
        setLoadingSucursales(false)
      }
    }

    if (isOpen) {
      fetchData()
    }
  }, [isOpen, caja, activeBranchId])

  const sucursalOptions = useMemo(() => {
    const opts = sucursales.map(s => ({
      value: s.id,
      label: s.sucursal_nombre || s.nombre_comercial || s.razon_social || 'Sucursal',
      sublabel: [s.razon_social, s.codigo_anexo ? `Anexo ${s.codigo_anexo}` : null]
        .filter(Boolean)
        .join(' · ')
    }))
    if (activeBranchId && !opts.some(o => String(o.value) === String(activeBranchId))) {
      opts.unshift({
        value: activeBranchId,
        label: user?.active_acceso?.sucursal_nombre || 'Sucursal activa'
      })
    }
    return opts
  }, [sucursales, activeBranchId, user])

  const usuarioOptions = useMemo(() => (
    usuarios.map(u => ({
      value: u.id,
      label: u.nombre_completo || u.nombre || u.usuario,
      sublabel: u.usuario
    }))
  ), [usuarios])

  const clearAllTimers = useCallback(() => {
    Object.values(debounceTimersRef.current).forEach(timer => {
      if (timer) clearTimeout(timer)
    })
    debounceTimersRef.current = {}
  }, [])

  useEffect(() => {
    clearAllTimers()
    setSerieStatus({})
    return () => clearAllTimers()
  }, [isOpen, caja, clearAllTimers])

  const scheduleValidateSerie = useCallback((docId, serieValue, targetBranchId) => {
    if (debounceTimersRef.current[docId]) {
      clearTimeout(debounceTimersRef.current[docId])
      delete debounceTimersRef.current[docId]
    }

    const seq = (requestSeqRef.current[docId] || 0) + 1
    requestSeqRef.current[docId] = seq

    const serieNorm = String(serieValue || '').trim().toUpperCase()
    if (!serieNorm) {
      setSerieStatus(prev => ({ ...prev, [docId]: { status: 'idle', message: '' } }))
      return
    }

    const pref = validarPrefijoLocal(docId, serieNorm)
    if (!pref.valido) {
      setSerieStatus(prev => ({ ...prev, [docId]: { status: 'invalid', message: pref.mensaje } }))
      return
    }

    if (!targetBranchId) {
      setSerieStatus(prev => ({
        ...prev,
        [docId]: { status: 'idle', message: 'Seleccione una sucursal para verificar duplicados' }
      }))
      return
    }

    setSerieStatus(prev => ({ ...prev, [docId]: { status: 'checking', message: 'Validando serie...' } }))

    debounceTimersRef.current[docId] = setTimeout(async () => {
      const res = await cajaController.validarSerie({
        serie: serieNorm,
        tipo_comprobante_id: docId,
        branch_id: targetBranchId,
        exclude_id: caja?.id || undefined
      })

      if (requestSeqRef.current[docId] !== seq) return

      if (res.success && res.data) {
        if (res.data.disponible) {
          setSerieStatus(prev => ({ ...prev, [docId]: { status: 'valid', message: 'Serie disponible' } }))
        } else {
          setSerieStatus(prev => ({
            ...prev,
            [docId]: { status: 'invalid', message: res.data.mensaje || 'Serie no válida o duplicada' }
          }))
        }
      } else {
        setSerieStatus(prev => ({ ...prev, [docId]: { status: 'idle', message: '' } }))
      }
    }, 300)
  }, [caja?.id])

  useEffect(() => {
    if (!isOpen) return
    const targetBranch = formData.branch_id || activeBranchId
    documentos.forEach(doc => {
      if (doc.habilitado && String(doc.serie || '').trim()) {
        scheduleValidateSerie(doc.id, doc.serie, targetBranch)
      }
    })
  }, [formData.branch_id, activeBranchId, isOpen, scheduleValidateSerie]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }))
  }

  const updateDoc = (index, field, value) => {
    const targetDoc = documentos[index]
    const nextValue = field === 'serie' ? String(value || '').toUpperCase() : value

    setDocumentos(prev => {
      const newDocs = [...prev]
      newDocs[index] = { ...newDocs[index], [field]: nextValue }
      return newDocs
    })

    if (!targetDoc) return
    const targetBranch = formData.branch_id || activeBranchId

    if (field === 'serie') {
      scheduleValidateSerie(targetDoc.id, nextValue, targetBranch)
    } else if (field === 'habilitado') {
      if (nextValue) {
        if (String(targetDoc.serie || '').trim()) {
          scheduleValidateSerie(targetDoc.id, targetDoc.serie, targetBranch)
        }
      } else {
        if (debounceTimersRef.current[targetDoc.id]) {
          clearTimeout(debounceTimersRef.current[targetDoc.id])
          delete debounceTimersRef.current[targetDoc.id]
        }
        requestSeqRef.current[targetDoc.id] = (requestSeqRef.current[targetDoc.id] || 0) + 1
        setSerieStatus(prev => {
          const next = { ...prev }
          delete next[targetDoc.id]
          return next
        })
      }
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const targetBranchId = formData.branch_id || activeBranchId
    if (!targetBranchId) {
      return toast.warning('Sucursal requerida', 'Debe seleccionar una sucursal para registrar la caja.')
    }

    const docsToSave = documentos.filter(d => d.habilitado)
    if (docsToSave.length === 0) {
      return toast.warning('Comprobantes requeridos', 'Debe habilitar al menos un tipo de comprobante.')
    }

    // Validar que los habilitados tengan serie, inicial correcta y no estén duplicados
    for (const d of docsToSave) {
      if (!d.serie || d.serie.trim() === '') {
        return toast.warning('Serie requerida', `Debe ingresar la serie para el documento: ${d.descripcion}`)
      }
      const pref = validarPrefijoLocal(d.id, d.serie)
      if (!pref.valido) {
        return toast.warning('Inicial de serie inválida', `${d.descripcion}: ${pref.mensaje}`)
      }
      const estadoSerie = serieStatus[d.id]
      if (estadoSerie?.status === 'checking') {
        return toast.info('Validación en curso', 'Espere un momento mientras se valida la disponibilidad de las series.')
      }
      if (estadoSerie?.status === 'invalid') {
        return toast.error('Serie duplicada o inválida', estadoSerie.message)
      }
    }

    setLoading(true)

    // usuario_id opcional: si está vacío (""), se envía null para no forzar o FK vacía
    const usuarioAsignado = formData.usuario_id && formData.usuario_id.trim() !== '' 
      ? formData.usuario_id 
      : null

    try {
      if (caja?.id) {
        // Modo Edición: Actualizamos solo el registro actual
        const doc = docsToSave[0] // En edición solo hay uno visible/habilitado
        const payload = {
          identificador_caja: formData.identificador_caja,
          nombre: formData.nombre,
          tipo_caja: formData.tipo_caja,
          activo: formData.activo,
          usuario_id: usuarioAsignado,
          serie: doc.serie.toUpperCase(),
          correlativo: doc.correlativo,
          tipo_comprobante_id: doc.id,
          branch_id: targetBranchId
        }
        const res = await cajaController.update(caja.id, payload)
        if (!res.success) throw new Error(res.error)
        toast.success('Serie actualizada', `La serie ${doc.serie.toUpperCase()} fue actualizada correctamente.`)
        onSave()
        onClose()
      } else {
        // Modo Creación: Creamos un registro por cada documento habilitado
        let creadas = 0
        for (const doc of docsToSave) {
          const payload = {
            identificador_caja: formData.identificador_caja,
            nombre: formData.nombre,
            tipo_caja: formData.tipo_caja,
            activo: formData.activo,
            usuario_id: usuarioAsignado,
            serie: doc.serie.toUpperCase(),
            correlativo: doc.correlativo,
            tipo_comprobante_id: doc.id,
            branch_id: targetBranchId
          }
          const res = await cajaController.create(payload)
          if (!res.success) {
            console.error(res.error)
            toast.error(`Error al guardar serie ${doc.serie.toUpperCase()}`, res.error || 'No se pudo registrar la serie.')
          } else {
            creadas += 1
          }
        }

        if (creadas > 0) {
          toast.success(
            'Caja guardada',
            creadas === 1
              ? 'La serie de caja fue registrada correctamente.'
              : `Se registraron ${creadas} series de caja correctamente.`
          )
          onSave()
          onClose()
        }
      }
    } catch (error) {
      console.error(error)
      toast.error('Error al guardar', error.message || 'Ocurrió un error inesperado al guardar.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant={variant}
      title={caja?.id ? 'Editar Caja / Serie' : 'Nueva Caja y Series'}
      subtitle={caja?.id ? 'Modifique la serie y correlativo de la caja' : 'Defina el identificador de la caja y active sus comprobantes'}
      confirmButtonId="cajaForm"
      confirmText={caja?.id ? 'Actualizar Serie' : 'Guardar Caja'}
      isProcessing={loading}
      maxWidth="max-w-2xl"
    >
      <form id="cajaForm" onSubmit={handleSubmit} className="space-y-5">
        
        {/* Cabecera de la Caja */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
          <div className="md:col-span-2">
            <SearchableSelect
              label="Sucursal *"
              options={sucursalOptions}
              value={formData.branch_id}
              onChange={(val) => setFormData(prev => ({ ...prev, branch_id: val }))}
              allowEmpty={false}
              disabled={(!esSuperAdmin && Boolean(activeBranchId)) || loadingSucursales}
              placeholder={loadingSucursales ? 'Cargando sucursales...' : 'Seleccione una sucursal...'}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Identificador *</label>
            <input
              type="text"
              name="identificador_caja"
              value={formData.identificador_caja}
              onChange={handleChange}
              maxLength={4}
              inputMode="numeric"
              placeholder="Ej. 0001"
              required
              className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all text-sm dark:text-white"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Nombre Caja *</label>
            <input
              type="text"
              name="nombre"
              required
              value={formData.nombre}
              onChange={handleChange}
              placeholder="Ej. Caja Principal o Administrador"
              className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all text-sm dark:text-white"
            />
          </div>

          <div>
            <SearchableSelect
              label="Tipo de Caja"
              options={TIPO_CAJA_OPTIONS}
              value={formData.tipo_caja}
              onChange={(val) => setFormData(prev => ({ ...prev, tipo_caja: val }))}
              allowEmpty={false}
            />
          </div>

          <div>
            <SearchableSelect
              label="Usuario Asignado (Opcional)"
              options={usuarioOptions}
              value={formData.usuario_id}
              onChange={(val) => setFormData(prev => ({ ...prev, usuario_id: val }))}
              allowEmpty={true}
              emptyOptionLabel="-- Sin usuario asignado (Disponible para todos) --"
              placeholder={loadingUsers ? 'Cargando usuarios...' : 'Seleccione un usuario...'}
              disabled={loadingUsers}
            />
          </div>
        </div>

        {/* Lista de Documentos y Series */}
        <div>
          <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-3">
            {caja?.id ? 'Documento a editar' : 'Selecciona los documentos y asigna sus series'}
          </label>
          <div className="space-y-2 max-h-64 overflow-y-auto pr-2 custom-scrollbar">
            {documentos.length > 0 ? (
              documentos.map((doc, index) => {
                // En modo edición solo mostramos el documento que se está editando
                if (caja?.id && doc.id !== caja.tipo_comprobante_id) return null

                const prefijoDoc = PREFIJO_SERIE_POR_COMPROBANTE[String(doc.id || '').toUpperCase()] || null
                const estadoSerie = serieStatus[doc.id] || { status: 'idle', message: '' }
                const borderSerieClass =
                  estadoSerie.status === 'valid'
                    ? 'border-emerald-500 dark:border-emerald-500 focus:ring-emerald-500/30'
                    : estadoSerie.status === 'invalid'
                      ? 'border-rose-500 dark:border-rose-500 focus:ring-rose-500/30'
                      : 'border-slate-300 dark:border-slate-600 focus:ring-blue-500'

                return (
                  <div 
                    key={doc.id} 
                    className={`flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-lg border transition-colors ${
                      doc.habilitado 
                        ? 'border-blue-200 bg-blue-50/50 dark:bg-blue-900/10 dark:border-blue-800/50' 
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <label className="flex items-center gap-3 cursor-pointer flex-1 min-w-[200px]">
                      {!caja?.id && (
                        <input
                          type="checkbox"
                          checked={doc.habilitado}
                          onChange={(e) => updateDoc(index, 'habilitado', e.target.checked)}
                          className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                        />
                      )}
                      <div className="flex flex-col">
                        <span className="text-sm font-medium text-slate-800 dark:text-slate-200">{doc.descripcion}</span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          Código: {doc.id}
                          {prefijoDoc ? ` · Inicial: ${prefijoDoc}` : ' · Inicial libre'}
                        </span>
                      </div>
                    </label>

                    {doc.habilitado && (
                      <div className="flex flex-col items-end gap-1 pl-7 sm:pl-0">
                        <div className="flex items-center gap-2">
                          <div className="w-24">
                            <input
                              type="text"
                              placeholder={prefijoDoc ? `${prefijoDoc}001` : 'Serie'}
                              maxLength={4}
                              value={doc.serie}
                              onChange={(e) => updateDoc(index, 'serie', e.target.value)}
                              className={`w-full px-3 py-1.5 bg-white dark:bg-slate-900 border rounded-md focus:ring-2 outline-none text-sm dark:text-white uppercase transition-colors ${borderSerieClass}`}
                              required
                            />
                          </div>
                          <div className="w-28">
                            <input
                              type="number"
                              placeholder="Correlativo"
                              value={doc.correlativo}
                              min="0"
                              onChange={(e) => updateDoc(index, 'correlativo', Number(e.target.value))}
                              className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm dark:text-white"
                              required
                            />
                          </div>
                        </div>
                        {estadoSerie.message && (
                          <span
                            className={`text-[11px] font-medium text-right ${
                              estadoSerie.status === 'valid'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : estadoSerie.status === 'invalid'
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            {estadoSerie.message}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )
              })
            ) : (
              <div className="p-4 text-sm text-slate-500 text-center border border-dashed rounded-lg dark:border-slate-700">
                Cargando documentos...
              </div>
            )}
          </div>
        </div>

        {/* Estado y Botones */}
        <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 mt-4">
          <input
            type="checkbox"
            id="activo"
            name="activo"
            checked={formData.activo}
            onChange={handleChange}
            className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
          />
          <label htmlFor="activo" className="text-sm font-medium text-slate-700 dark:text-slate-300">
            {caja?.id ? 'Serie Activa' : 'Activar Cajas Creadas'}
          </label>
        </div>

      </form>
    </Modal>
  )
}
