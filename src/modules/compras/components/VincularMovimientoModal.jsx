import { useState, useEffect, useMemo } from 'react'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import { comprasController } from '../controllers/comprasController.js'
import { toast } from '../../../utils/toast.js'

export default function VincularMovimientoModal({
  isOpen,
  onClose,
  compra,
  movimientos = [],
  onSuccess,
}) {
  const [movimientoId, setMovimientoId] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (isOpen) setMovimientoId('')
  }, [isOpen, compra?.id])

  const options = useMemo(() => {
    const sorted = [...movimientos].sort((a, b) => {
      const aMatch = a.id_proveedor === compra?.id_proveedor ? 0 : 1
      const bMatch = b.id_proveedor === compra?.id_proveedor ? 0 : 1
      return aMatch - bMatch
    })
    return sorted.map((m) => ({
      value: m.id,
      label: `${m.nro_documento_sunat || m.numero || 'Ingreso'} · ${m.proveedor_razon_social || 'Proveedor'}`,
      sublabel: `${String(m.fecha_movimiento || '').slice(0, 10)} · S/ ${Number(m.total || 0).toFixed(2)}`,
    }))
  }, [movimientos, compra?.id_proveedor])

  if (!compra) return null

  const handleConfirm = async () => {
    if (!movimientoId) {
      toast.warning('Movimiento obligatorio', 'Seleccione un ingreso de almacén procesado sin compra.')
      return
    }
    setIsSubmitting(true)
    const res = await comprasController.vincularMovimiento(compra.id, {
      movimiento_almacen_id: movimientoId,
    })
    setIsSubmitting(false)
    if (res.success) {
      toast.success('Flujo inverso vinculado', 'El ingreso de almacén quedó enlazado a la compra sin re-mover stock.')
      onSuccess?.()
      onClose?.()
    } else {
      toast.error('Error al vincular', res.message)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant="modal"
      size="lg"
      title="Vincular Ingreso de Almacén Previo (Flujo Inverso R75)"
      subtitle={`Compra ${compra.serie}-${compra.correlativo} · Sin volver a mover inventario`}
      confirmText="Vincular Ingreso"
      onConfirm={handleConfirm}
      isProcessing={isSubmitting}
    >
      <div className="space-y-4 text-xs">
        <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
          Seleccione un ingreso de almacén ya <strong>Procesado</strong> (por ejemplo, registrado con Guía de Remisión 09)
          que aún no esté vinculado a ninguna compra. La compra pasará a estado <strong>RECIBIDO</strong> y consolidará
          la obligación única en Cuentas por Pagar.
        </p>

        <SearchableSelect
          label="Movimiento de Almacén Procesado *"
          options={options}
          value={movimientoId}
          onChange={(val) => setMovimientoId(val || '')}
          allowEmpty={false}
          placeholder="Buscar por guía, número o proveedor..."
        />

        {options.length === 0 && (
          <p className="text-[11px] text-amber-600 font-semibold">
            No se encontraron ingresos de almacén procesados pendientes de vinculación en esta sucursal.
          </p>
        )}
      </div>
    </Modal>
  )
}
