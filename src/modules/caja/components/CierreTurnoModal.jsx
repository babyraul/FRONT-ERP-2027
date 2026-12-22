import { useState, useEffect, useMemo } from 'react'
import Modal from '../../../components/ui/Modal.jsx'
import { toast } from '../../../utils/toast.js'
import { formatearMoneda } from '../../../utils/Operaciones.js'
import { usePermission } from '../../../hooks/usePermission'
import {
  ArrowRightIcon,
  BanknotesIcon,
  CreditCardIcon,
  EyeSlashIcon
} from '@heroicons/react/24/outline'

const DENOMINACIONES_BILLETES = [
  { valor: 200, label: 'S/ 200' },
  { valor: 100, label: 'S/ 100' },
  { valor: 50, label: 'S/ 50' },
  { valor: 20, label: 'S/ 20' },
  { valor: 10, label: 'S/ 10' }
]

const DENOMINACIONES_MONEDAS = [
  { valor: 5, label: 'S/ 5.00' },
  { valor: 2, label: 'S/ 2.00' },
  { valor: 1, label: 'S/ 1.00' },
  { valor: 0.5, label: 'S/ 0.50' },
  { valor: 0.2, label: 'S/ 0.20' },
  { valor: 0.1, label: 'S/ 0.10' }
]

const DENOMINACIONES_ESTANDAR = [...DENOMINACIONES_BILLETES, ...DENOMINACIONES_MONEDAS]

export default function CierreTurnoModal({
  isOpen,
  onClose,
  onSave,
  turno,
  metodosPago = [],
  isProcessing = false,
  variant = 'inline'
}) {
  const { hasPermission } = usePermission()
  // Permiso especial: Si NO lo tiene, opera en Blind Closing (Cierre a Ciegas)
  const puedeVerTotales = hasPermission('caja.ver_totales_cierre')

  const [declarados, setDeclarados] = useState({})
  const [observacion, setObservacion] = useState('')
  const [cantidadesArqueo, setCantidadesArqueo] = useState({})
  const [activeTab, setActiveTab] = useState('arqueo') // 'arqueo' | 'declaracion'
  const [imgErrors, setImgErrors] = useState({})
  const [focusedMetodoId, setFocusedMetodoId] = useState(null)
  const [editingText, setEditingText] = useState('')

  // Filtrar activos y ordenar según la columna 'orden' de la base de datos (tipo_metodo_pago)
  const metodosOrdenados = useMemo(() => {
    return [...(Array.isArray(metodosPago) ? metodosPago : [])]
      .filter((m) => m.activo !== false)
      .sort((a, b) => (Number(a.orden) || 0) - (Number(b.orden) || 0))
  }, [metodosPago])

  const efectivoMetodoId = useMemo(() => {
    const found = metodosOrdenados.find(
      (m) => String(m.id) === '1' || String(m.id) === '01' || String(m.nombre || '').toUpperCase().includes('EFECTIVO')
    )
    return found ? String(found.id) : '1'
  }, [metodosOrdenados])

  useEffect(() => {
    if (isOpen && turno) {
      const mapa = {}
      metodosOrdenados.forEach((m) => {
        const mId = String(m.id)
        const esEfectivo = mId === efectivoMetodoId
        if (puedeVerTotales) {
          const totalTurnoItem = Array.isArray(turno.totales)
            ? turno.totales.find((t) => String(t.metodo_pago_id) === mId)
            : null
          if (esEfectivo && turno.efectivo_total_en_caja !== undefined) {
            mapa[mId] = turno.efectivo_total_en_caja
          } else {
            mapa[mId] = totalTurnoItem?.monto_sistema ?? 0
          }
        } else {
          mapa[mId] = ''
        }
      })
      setDeclarados(mapa)
      setObservacion('Cierre regular de operaciones del turno')
      setCantidadesArqueo({})
      setActiveTab('arqueo')
      setFocusedMetodoId(null)
      setEditingText('')
    }
  }, [isOpen, turno, puedeVerTotales, metodosOrdenados, efectivoMetodoId])

  // Desglose reactivo de billetes y monedas
  const desgloseEfectivo = useMemo(() => {
    return DENOMINACIONES_ESTANDAR.map(d => {
      const cant = cantidadesArqueo[d.valor] || 0
      const subtotal = Math.round(d.valor * cant * 100) / 100
      return {
        ...d,
        cantidad: cant,
        subtotal
      }
    })
  }, [cantidadesArqueo])

  // Total acumulado por el desglose físico de billetes y monedas
  const totalArqueoEfectivo = useMemo(() => {
    return Math.round(desgloseEfectivo.reduce((acc, curr) => acc + curr.subtotal, 0) * 100) / 100
  }, [desgloseEfectivo])

  // Actualizar cantidades del conteo físico
  const handleCantidadArqueoChange = (valorDenom, cantidad) => {
    const cantNum = cantidad === '' ? '' : Math.max(0, parseInt(cantidad, 10) || 0)
    setCantidadesArqueo(prev => {
      const next = { ...prev, [valorDenom]: cantNum }
      // Recalcular y enlazar inmediatamente con el monto declarado de efectivo ('1')
      const nuevoTotal = DENOMINACIONES_ESTANDAR.reduce((acc, d) => {
        const c = next[d.valor] || 0
        return acc + Math.round(d.valor * c * 100) / 100
      }, 0)
      setDeclarados(decPrev => ({
        ...decPrev,
        [efectivoMetodoId]: Math.round(nuevoTotal * 100) / 100
      }))
      return next
    })
  }

  if (!isOpen || !turno) return null

  const requiereDeclaracionEfectivo =
    turno.requiere_declaracion_efectivo !== undefined
      ? Boolean(turno.requiere_declaracion_efectivo)
      : Number(turno.monto_apertura || 0) > 0 ||
        Number(turno.efectivo_total_en_caja || 0) > 0 ||
        Number(turno.efectivo_ventas_pagos || 0) > 0

  const valorEfectivoRaw = declarados[efectivoMetodoId] ?? declarados['1'] ?? declarados['01']
  const efectivoVacio = valorEfectivoRaw === '' || valorEfectivoRaw === undefined || valorEfectivoRaw === null
  const efectivoDeclarado = Number(valorEfectivoRaw || 0)
  const efectivoEsperado = Number(turno.efectivo_total_en_caja ?? turno.monto_apertura ?? 0)
  const efectivoInvalido =
    requiereDeclaracionEfectivo &&
    (efectivoVacio ||
      (puedeVerTotales && efectivoDeclarado <= 0 && efectivoEsperado > 0) ||
      (!puedeVerTotales && efectivoDeclarado <= 0 && Number(turno.monto_apertura || 0) > 0))

  const handleMontoFocus = (metodoId) => {
    const mId = String(metodoId)
    const actual = declarados[mId]
    setFocusedMetodoId(mId)
    setEditingText(actual === '' || actual === undefined || actual === null ? '' : String(actual))
  }

  const handleMontoChange = (metodoId, rawValue) => {
    const mId = String(metodoId)
    const cleaned = String(rawValue ?? '').replace(/,/g, '').replace(/[^\d.]/g, '')
    const parts = cleaned.split('.')
    const normalized = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned

    setEditingText(normalized)
    setDeclarados((prev) => ({
      ...prev,
      [mId]: normalized === '' ? '' : Number(normalized)
    }))
  }

  const handleMontoBlur = (metodoId) => {
    const mId = String(metodoId)
    setFocusedMetodoId(null)
    setEditingText('')
    setDeclarados((prev) => {
      const val = prev[mId]
      if (val === '' || val === undefined || val === null || !Number.isFinite(Number(val))) {
        return { ...prev, [mId]: '' }
      }
      return { ...prev, [mId]: Math.round(Number(val) * 100) / 100 }
    })
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (isProcessing) return

    const listaCierre = metodosOrdenados.map((m) => ({
      metodo_pago_id: String(m.id),
      monto_declarado: Number(declarados[String(m.id)] || 0)
    }))

    // Regla de Negocio VAL-DUR-02:
    if (requiereDeclaracionEfectivo) {
      if (efectivoVacio) {
        setActiveTab('declaracion')
        toast.error('Debe declarar el monto físico en efectivo antes de confirmar el cierre')
        return
      }

      if (efectivoDeclarado <= 0 && efectivoEsperado > 0) {
        setActiveTab('declaracion')
        toast.error('El monto físico no puede ser cero, por favor ingresar la cantidad solicitada')
        return
      }
    }

    const conteos = desgloseEfectivo
      .filter(d => d.cantidad > 0)
      .map(d => ({
        denominacion: d.valor,
        cantidad: d.cantidad,
        subtotal: d.subtotal
      }))

    const arqueo = {
      billete_200: cantidadesArqueo[200] || 0,
      billete_100: cantidadesArqueo[100] || 0,
      billete_50: cantidadesArqueo[50] || 0,
      billete_20: cantidadesArqueo[20] || 0,
      billete_10: cantidadesArqueo[10] || 0,
      moneda_5: cantidadesArqueo[5] || 0,
      moneda_2: cantidadesArqueo[2] || 0,
      moneda_1: cantidadesArqueo[1] || 0,
      moneda_050: cantidadesArqueo[0.5] || 0,
      moneda_020: cantidadesArqueo[0.2] || 0,
      moneda_010: cantidadesArqueo[0.1] || 0
    }

    onSave({
      totales_cierre: listaCierre,
      observacion_general: observacion,
      conteos,
      arqueo
    })
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant={variant}
      title={`Cierre de Caja — ${turno.identificador_caja}`}
      confirmButtonId="cierre-turno-form"
      confirmText="Confirmar y Cerrar Caja"
      isProcessing={isProcessing}
      maxWidth="max-w-full"
    >
      <form id="cierre-turno-form" onSubmit={handleSubmit} className="space-y-4">
        {/* ── NAVEGACIÓN TIPO FIXED SUB-HEADER ── */}
        <div className="sticky -top-6 -mx-6 px-6 py-2 bg-slate-50/95 dark:bg-slate-900/95 backdrop-blur-md z-20 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-1.5 p-1 bg-slate-200/70 dark:bg-slate-800/80 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('arqueo')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${activeTab === 'arqueo'
                ? 'bg-white dark:bg-slate-900 text-[#01a59c] dark:text-teal-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
            >
              <BanknotesIcon className="h-4 w-4" />
              <span>1. Arqueo de Efectivo</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${activeTab === 'arqueo'
                ? 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300'
                : 'bg-slate-300/60 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                }`}>
                {formatearMoneda(totalArqueoEfectivo, { withSymbol: true })}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('declaracion')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${activeTab === 'declaracion'
                ? 'bg-white dark:bg-slate-900 text-[#01a59c] dark:text-teal-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
            >
              <CreditCardIcon className="h-4 w-4" />
              <span>2. Declaración de Montos</span>
              {efectivoInvalido && (
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" title="Falta declarar efectivo obligatorio" />
              )}
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${activeTab === 'declaracion'
                ? 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300'
                : 'bg-slate-300/60 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                }`}>
                {metodosOrdenados.length}
              </span>
            </button>
          </div>
        </div>

        {/* Banner informativo de Cierre a Ciegas (si no tiene el permiso caja.ver_totales_cierre) */}
        {!puedeVerTotales && (
          <div className="flex items-center gap-3 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 text-xs text-amber-800 dark:text-amber-200">
            <EyeSlashIcon className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
            <div>
              <span className="font-bold">Modo Cierre a Ciegas Activo:</span>{' '}
              Por políticas de seguridad y control interno, debe realizar el arqueo y declarar los montos físicos reales encontrados en caja. Los saldos teóricos calculados por el sistema permanecen ocultos.
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════
            SECCIÓN 1: ARQUEO FÍSICO DE EFECTIVO
        ══════════════════════════════════════════════════════════════ */}
        {activeTab === 'arqueo' && (
          <div className="space-y-4 animate-in fade-in duration-150">
            <div className="border border-slate-200/80 dark:border-slate-800 rounded-xl bg-slate-50/50 dark:bg-slate-800/30 overflow-hidden">
              <div className="w-full p-3 flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200">
                <div className="flex items-center gap-2">
                  <BanknotesIcon className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Arqueo Físico de Billetes y Monedas en Efectivo</span>
                </div>
                <span className="text-emerald-600 dark:text-emerald-400 font-black">
                  {formatearMoneda(totalArqueoEfectivo, { withSymbol: true })}
                </span>
              </div>

              <div className="p-3 border-t border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Billetes */}
                <div className="border border-slate-200/70 dark:border-slate-800 rounded-xl overflow-hidden">
                  <div className="bg-slate-100/70 dark:bg-slate-800/60 px-3 py-1 font-bold text-[10px] uppercase text-slate-600 dark:text-slate-300">
                    Billetes
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {DENOMINACIONES_BILLETES.map((b) => {
                      const item = desgloseEfectivo.find(d => d.valor === b.valor) || { cantidad: 0, subtotal: 0 }
                      return (
                        <div key={b.valor} className="px-2.5 py-1 flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-700 dark:text-slate-300 w-16">{b.label}</span>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            placeholder="0"
                            value={cantidadesArqueo[b.valor] ?? ''}
                            onChange={(e) => handleCantidadArqueoChange(b.valor, e.target.value)}
                            className="w-16 px-1.5 py-0.5 border border-slate-200 dark:border-slate-700 rounded text-center font-bold text-xs bg-slate-50 dark:bg-slate-800 focus:bg-white outline-none"
                          />
                          <span className="w-20 text-right font-bold text-slate-800 dark:text-slate-200 text-xs">
                            {formatearMoneda(item.subtotal, { withSymbol: true })}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Monedas */}
                <div className="border border-slate-200/70 dark:border-slate-800 rounded-xl overflow-hidden">
                  <div className="bg-slate-100/70 dark:bg-slate-800/60 px-3 py-1 font-bold text-[10px] uppercase text-slate-600 dark:text-slate-300">
                    Monedas
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {DENOMINACIONES_MONEDAS.map((m) => {
                      const item = desgloseEfectivo.find(d => d.valor === m.valor) || { cantidad: 0, subtotal: 0 }
                      return (
                        <div key={m.valor} className="px-2.5 py-1 flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-700 dark:text-slate-300 w-16">{m.label}</span>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            placeholder="0"
                            value={cantidadesArqueo[m.valor] ?? ''}
                            onChange={(e) => handleCantidadArqueoChange(m.valor, e.target.value)}
                            className="w-16 px-1.5 py-0.5 border border-slate-200 dark:border-slate-700 rounded text-center font-bold text-xs bg-slate-50 dark:bg-slate-800 focus:bg-white outline-none"
                          />
                          <span className="w-20 text-right font-bold text-slate-800 dark:text-slate-200 text-xs">
                            {formatearMoneda(item.subtotal, { withSymbol: true })}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════
            SECCIÓN 2: DECLARACIÓN DE MONTOS Y OBSERVACIONES
        ══════════════════════════════════════════════════════════════ */}
        {activeTab === 'declaracion' && (
          <div className="space-y-4 animate-in fade-in duration-150">
            {/* Declaración Consolidada por Medio de Pago */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Montos Declarados por Método de Pago
                </label>
                <span className="text-[11px] text-slate-400 font-medium">
                  Especifique el arqueo por cada método
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                {metodosOrdenados.length === 0 ? (
                  <div className="p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500 dark:text-slate-400">
                    No hay métodos de pago activos configurados en el sistema.
                  </div>
                ) : metodosOrdenados.map((m) => {
                  const mId = String(m.id)
                  const valorActual = declarados[mId] ?? ''
                  const esEfectivo = mId === efectivoMetodoId
                  const esEfectivoObligatorio = esEfectivo && requiereDeclaracionEfectivo
                  const mostrarErrorEfectivo = esEfectivo && efectivoInvalido
                  const color = m.color || (esEfectivo ? '#10b981' : '#01a59c')
                  const hasImgError = imgErrors[mId]
                  const valorNum = Number(valorActual || 0)

                  // Buscar monto esperado del sistema para dar contexto visual
                  const totalTurnoItem = Array.isArray(turno.totales)
                    ? turno.totales.find(t => String(t.metodo_pago_id) === mId)
                    : null
                  const montoSistemaEsperado = esEfectivo
                    ? (turno.efectivo_total_en_caja ?? totalTurnoItem?.monto_sistema ?? 0)
                    : (totalTurnoItem?.monto_sistema ?? 0)
                  const diferenciaPreliminar = valorNum - montoSistemaEsperado
                  const isFocused = focusedMetodoId === mId
                  const inputDisplayValue = isFocused
                    ? editingText
                    : (valorActual === '' ? '' : formatearMoneda(valorActual))

                  return (
                    <div
                      key={mId}
                      style={{
                        borderLeftColor: mostrarErrorEfectivo ? '#f43f5e' : color,
                        borderLeftWidth: '4px'
                      }}
                      className={`p-3 bg-white dark:bg-slate-900 border rounded-xl flex items-center justify-between gap-3 shadow-sm hover:shadow-sm transition-all ${mostrarErrorEfectivo
                        ? 'border-rose-400 dark:border-rose-600 bg-rose-50/40 dark:bg-rose-950/20'
                        : 'border-slate-200/80 dark:border-slate-800'
                        }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Contenedor del ícono o imagen del método con su color temático */}
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border transition-transform p-1.5"
                          style={{
                            backgroundColor: `${color}15`,
                            borderColor: `${color}35`
                          }}
                        >
                          {m.imagen_url && !hasImgError ? (
                            <img
                              src={m.imagen_url}
                              alt={m.nombre}
                              onError={() => setImgErrors((prev) => ({ ...prev, [mId]: true }))}
                              className="h-7 w-7 object-contain drop-shadow-sm"
                            />
                          ) : (
                            <CreditCardIcon
                              className="h-6 w-6"
                              style={{ color: color }}
                            />
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-xs uppercase tracking-tight text-slate-800 dark:text-slate-100 truncate">
                              {m.nombre}
                            </span>
                            {esEfectivoObligatorio && (
                              <span className="text-[10px] px-2 py-0.5 bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 rounded-full font-bold">
                                Obligatorio
                              </span>
                            )}
                            {esEfectivo && totalArqueoEfectivo > 0 && (
                              <span className="text-[10px] px-2 py-0.5 bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400 rounded-full font-bold">
                                Arqueo {formatearMoneda(totalArqueoEfectivo, { withSymbol: true })}
                              </span>
                            )}
                          </div>
                          {puedeVerTotales ? (
                            <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-400">
                              <span>Sistema: <strong className=" text-slate-600 dark:text-slate-300">{formatearMoneda(montoSistemaEsperado, { withSymbol: true })}</strong></span>
                              {valorActual !== '' && (
                                <span className={` text-[10px] font-bold ${Math.abs(diferenciaPreliminar) < 0.01
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : diferenciaPreliminar > 0
                                    ? 'text-blue-600 dark:text-blue-400'
                                    : 'text-rose-600 dark:text-rose-400'
                                  }`}>
                                  ({diferenciaPreliminar >= 0 ? `+${formatearMoneda(diferenciaPreliminar)}` : `-${formatearMoneda(Math.abs(diferenciaPreliminar))}`})
                                </span>
                              )}
                            </div>
                          ) : (
                            <div className="mt-0.5 text-[11px] text-slate-400 italic ">
                              Total del sistema: [Oculto]
                            </div>
                          )}
                          {mostrarErrorEfectivo && (
                            <p className="mt-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                              Obligatorio: ingrese el monto físico en efectivo para cerrar caja.
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Input de monto declarado con estilo destacado */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        <div className="relative">
                          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs  font-bold text-slate-400">
                            S/
                          </span>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={inputDisplayValue}
                            onFocus={() => handleMontoFocus(mId)}
                            onChange={(e) => handleMontoChange(mId, e.target.value)}
                            onBlur={() => handleMontoBlur(mId)}
                            placeholder="0.00"
                            className={`w-32 sm:w-36 pl-8 pr-2.5 py-1.5 border rounded-lg text-right tabular-nums font-bold text-sm bg-slate-50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 outline-none transition-all ${mostrarErrorEfectivo
                              ? 'border-rose-400 dark:border-rose-600 focus:ring-rose-300 dark:focus:ring-rose-700'
                              : 'border-slate-200 dark:border-slate-700 focus:ring-slate-300 dark:focus:ring-slate-600'
                              }`}
                          />
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {puedeVerTotales && (Number(turno.total_ventas_credito || 0) > 0 || Number(turno.cantidad_ventas_credito || 0) > 0) && (
              <div className="p-3 bg-amber-50/40 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/40 border-l-4 border-l-amber-500 rounded-xl flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border border-amber-300/60 dark:border-amber-700/50 bg-amber-100/70 dark:bg-amber-900/40">
                    <CreditCardIcon className="h-6 w-6 text-amber-600 dark:text-amber-400" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-xs uppercase tracking-tight text-slate-800 dark:text-slate-100">
                        VENTAS AL CRÉDITO (INFORMATIVO)
                      </span>
                      <span className="text-[10px] px-2 py-0.5 bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 rounded-full font-bold">
                        {turno.cantidad_ventas_credito || 0} comprobante(s)
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      No ingresa dinero a caja — registrado en Cuentas por Cobrar
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-sm font-black tabular-nums text-amber-700 dark:text-amber-300">
                    {formatearMoneda(turno.total_ventas_credito || 0, { withSymbol: true })}
                  </span>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Observaciones del Cierre
              </label>
              <textarea
                rows="2"
                value={observacion}
                onChange={(e) => setObservacion(e.target.value)}
                placeholder="Observación o justificación sobre el balance del turno..."
                className="input-field text-sm resize-none"
              />
            </div>
          </div>
        )}
      </form>
    </Modal>
  )
}
