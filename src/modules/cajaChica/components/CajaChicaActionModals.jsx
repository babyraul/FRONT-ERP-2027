import Modal from '../../../components/ui/Modal.jsx'
import { ModalConfirmacion } from '../../../components/ui/ModalConfirmacion.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'

export default function CajaChicaActionModals({
  user,
  canAutoAprobarRevision,
  simboloMoneda,
  anularTarget,
  anularValeTarget,
  onCloseAnular,
  motivoAnulacion,
  setMotivoAnulacion,
  handleConfirmAnular,
  anulando,
  revisionTarget,
  onCloseRevision,
  getRevisionOptionsForMov,
  estadoRevision,
  setEstadoRevision,
  notaRevision,
  setNotaRevision,
  handleGuardarRevision,
  revisando,
  enviarComprasTarget,
  onCloseEnviarCompras,
  confirmarEnviarCompras,
  enviandoCompras,
  sustentoTarget,
  onCloseSustento
}) {
  return (
    <>
      {(anularTarget || anularValeTarget) && (
        <Modal
          isOpen={Boolean(anularTarget || anularValeTarget)}
          onClose={onCloseAnular}
          variant="modal"
          size="md"
          title={anularValeTarget ? 'Anular Vale Provisional' : 'Anular Movimiento de Caja Chica'}
          confirmText="Confirmar Anulación"
          onConfirm={handleConfirmAnular}
          isProcessing={anulando}
        >
          <div className="space-y-2 text-xs">
            <p className="text-slate-600 dark:text-slate-300">
              {anularValeTarget
                ? `Se anulará el vale ${anularValeTarget.correlativo} y se restituirá el saldo.`
                : 'La anulación lógica revertirá el saldo en caja chica y quedará registrada en auditoría.'}
            </p>
            <input
              type="text"
              value={motivoAnulacion}
              onChange={(e) => setMotivoAnulacion(e.target.value)}
              placeholder="Motivo obligatorio de anulación..."
              className="w-full px-3.5 py-2.5 bg-slate-50/60 dark:bg-slate-800/70 border-2 border-slate-200 dark:border-slate-700 rounded-xl focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 focus:outline-none"
            />
          </div>
        </Modal>
      )}

      {revisionTarget && (
        <Modal
          isOpen={Boolean(revisionTarget)}
          onClose={onCloseRevision}
          variant="modal"
          size="md"
          title="Revisión Contable / Administrativa"
          confirmText="Guardar Revisión"
          onConfirm={handleGuardarRevision}
          isProcessing={revisando}
        >
          <div className="space-y-3 text-xs">
            {user?.id && revisionTarget.usuario_id === user.id && !canAutoAprobarRevision && (
              <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 text-amber-800 dark:text-amber-200">
                Segregación de funciones (R201): No puedes auto-aprobar como REVISADO un movimiento registrado por ti mismo.
              </div>
            )}
            <SearchableSelect
              label="Estado de Revisión *"
              options={getRevisionOptionsForMov(revisionTarget)}
              value={estadoRevision}
              onChange={(v) => setEstadoRevision(v || 'OBSERVADO')}
              allowEmpty={false}
            />
            <div>
              <label className="block font-bold mb-1">Nota de Revisión / Observación</label>
              <textarea
                rows={2}
                value={notaRevision}
                onChange={(e) => setNotaRevision(e.target.value)}
                placeholder="Ej. Comprobante conforme o detalle de observación..."
                className="w-full px-3.5 py-2.5 bg-slate-50/60 dark:bg-slate-800/70 border-2 border-slate-200 dark:border-slate-700 rounded-xl focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 focus:outline-none"
              />
            </div>
          </div>
        </Modal>
      )}

      <ModalConfirmacion
        isOpen={Boolean(enviarComprasTarget)}
        onClose={() => !enviandoCompras && onCloseEnviarCompras()}
        onConfirm={confirmarEnviarCompras}
        isLoading={enviandoCompras}
        variant="primary"
        title="¿Enviar comprobante a Compras?"
        message={
          enviarComprasTarget
            ? `Se generará el registro formal en Compras y Cuentas por Pagar (ya pagado) para ${enviarComprasTarget.serie}-${enviarComprasTarget.correlativo} por ${simboloMoneda} ${Number(enviarComprasTarget.total || 0).toFixed(2)}, sin volver a descontar saldo de Caja Chica.`
            : ''
        }
        confirmText="Sí, enviar a Compras"
      />

      {sustentoTarget && (
        <Modal
          isOpen={Boolean(sustentoTarget)}
          onClose={onCloseSustento}
          variant="modal"
          size="lg"
          title="Sustento Digital del Gasto"
          hideConfirm={true}
          cancelText="Cerrar"
        >
          <div className="space-y-3 text-xs">
            {sustentoTarget.foto_comprobante && (
              <img
                src={sustentoTarget.foto_comprobante}
                alt="Comprobante"
                className="max-h-[420px] mx-auto rounded-lg border border-slate-200"
              />
            )}
            {sustentoTarget.archivo_pdf && (
              <iframe title="Sustento PDF" src={sustentoTarget.archivo_pdf} className="w-full h-[420px] rounded-lg border" />
            )}
          </div>
        </Modal>
      )}
    </>
  )
}
