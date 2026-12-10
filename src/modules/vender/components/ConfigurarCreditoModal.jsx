import React, { useState, useEffect, useMemo } from 'react'
import Modal from '../../../components/ui/Modal.jsx'
import { calcularCronogramaCredito, getFechaLimaIso } from '../../../utils/Operaciones.js'
import { toast } from '../../../utils/toast.js'

export default function ConfigurarCreditoModal({
  isOpen,
  onClose,
  cliente,
  totalVenta = 0,
  initialConfig = null,
  onConfirm
}) {
  const [diasInput, setDiasInput] = useState('30')
  const [cuotasInput, setCuotasInput] = useState('1')

  useEffect(() => {
    if (!isOpen) return
    const diasDefault = initialConfig?.cant_dias_credito ?? cliente?.dias_credito_pactado ?? 30
    const cuotasDefault = initialConfig?.cant_cuotas ?? cliente?.cantidad_cuotas ?? 1
    setDiasInput(String(Math.max(1, Number(diasDefault) || 30)))
    setCuotasInput(String(Math.max(1, Number(cuotasDefault) || 1)))
  }, [isOpen, initialConfig, cliente])

  const diasNum = Number(diasInput)
  const cuotasNum = Number(cuotasInput)

  const cronograma = useMemo(() => {
    return calcularCronogramaCredito({
      totalVisual: Number(totalVenta || 0),
      cantDiasCredito: diasNum,
      cantCuotas: cuotasNum,
      fechaEmision: getFechaLimaIso()
    })
  }, [totalVenta, diasNum, cuotasNum])

  // Verificar límite de crédito si el cliente tiene uno configurado (> 0)
  const limiteCredito = Number(cliente?.limite_credito_int || 0) / 100
  const saldoUtilizado = Number(cliente?.saldo_utilizado_int || 0) / 100
  const excedeLimite = limiteCredito > 0 && (saldoUtilizado + Number(totalVenta || 0)) > limiteCredito

  const handleConfirm = () => {
    if (!cronograma.valid) {
      toast.error('Configuración de crédito inválida', cronograma.error)
      return
    }
    if (excedeLimite) {
      toast.error(
        'Límite de crédito excedido',
        `El monto supera la línea disponible del cliente (Disponible: S/ ${(limiteCredito - saldoUtilizado).toFixed(2)}).`
      )
      return
    }
    onConfirm({
      cant_dias_credito: cronograma.cant_dias_credito,
      cant_cuotas: cronograma.cant_cuotas,
      fecha_vencimiento: cronograma.fecha_vencimiento,
      cuotas: cronograma.cuotas
    })
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant="modal"
      size="lg"
      title="Configurar Pago al Crédito"
      subtitle={cliente ? `${cliente.nombre_razon_social || cliente.razonSocial} (${cliente.numero_documento})` : undefined}
      confirmText="Confirmar Crédito"
      onConfirm={handleConfirm}
    >
      <div className="space-y-4">
        {/* Resumen Cliente y Monto */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs">
          <div>
            <span className="text-slate-400 block font-medium">Total a Financiar</span>
            <span className="font-mono font-black text-base text-[#01a59c]">
              S/ {Number(totalVenta || 0).toFixed(2)}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block font-medium">Fecha Base (Lima)</span>
            <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
              {getFechaLimaIso()}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block font-medium">Línea de Crédito</span>
            {limiteCredito > 0 ? (
              <span className={`font-mono font-bold ${excedeLimite ? 'text-rose-600' : 'text-emerald-600 dark:text-emerald-400'}`}>
                Disp: S/ {(limiteCredito - saldoUtilizado).toFixed(2)} / S/ {limiteCredito.toFixed(2)}
              </span>
            ) : (
              <span className="font-semibold text-slate-600 dark:text-slate-300">Sin tope fijo</span>
            )}
          </div>
        </div>

        {/* Inputs: Días y Cuotas */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Cantidad de Días de Crédito *
            </label>
            <input
              type="number"
              min="1"
              step="1"
              value={diasInput}
              onChange={(e) => setDiasInput(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono font-bold text-slate-900 dark:text-white focus:border-[#01a59c] outline-none"
              placeholder="Ej. 30"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Cantidad de Cuotas *
            </label>
            <input
              type="number"
              min="1"
              step="1"
              value={cuotasInput}
              onChange={(e) => setCuotasInput(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono font-bold text-slate-900 dark:text-white focus:border-[#01a59c] outline-none"
              placeholder="Ej. 3"
            />
          </div>
        </div>

        {/* Mensajes de Validación */}
        {!cronograma.valid && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-semibold">
            {cronograma.error}
          </div>
        )}

        {excedeLimite && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-semibold">
            El importe total supera el límite de crédito disponible del cliente.
          </div>
        )}

        {/* Vista previa de fechas de cobro */}
        {cronograma.valid && (
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                Cronograma Automático de Cobro
              </span>
              <span className="text-xs font-mono text-slate-500">
                Vencimiento final: <strong className="text-slate-800 dark:text-white">{cronograma.fecha_vencimiento}</strong>
              </span>
            </div>

            <div className="table-container max-h-56 overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="table-thead">
                  <tr>
                    <th className="p-2 text-center">Cuota</th>
                    <th className="p-2 text-center">Fecha de Cobro</th>
                    <th className="p-2 text-right">Monto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {cronograma.cuotas.map((c) => (
                    <tr key={c.numero_cuota} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="p-2 text-center font-bold text-slate-700 dark:text-slate-200">
                        #{c.numero_cuota}
                      </td>
                      <td className="p-2 text-center font-mono text-slate-700 dark:text-slate-300">
                        {c.fecha_programada}
                      </td>
                      <td className="p-2 text-right font-mono font-bold text-slate-900 dark:text-white">
                        S/ {c.monto.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}
