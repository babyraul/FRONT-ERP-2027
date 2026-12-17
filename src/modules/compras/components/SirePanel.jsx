import SireFilters from './SireFilters.jsx'
import SireTable from './SireTable.jsx'
import SireSyncModal from './SireSyncModal.jsx'
import SireImportModal from './SireImportModal.jsx'

export default function SirePanel({ sire, onConvertirACompra, onConciliar }) {
  if (!sire) return null

  return (
    <div className="space-y-4">
      <SireFilters
        periodoMMAAAA={sire.periodoMMAAAA}
        onPeriodoChange={sire.setPeriodoMMAAAA}
        estadoFiltro={sire.estadoFiltro}
        onEstadoChange={sire.setEstadoFiltro}
        tipoComprobante={sire.tipoComprobante}
        onTipoComprobanteChange={sire.setTipoComprobante}
        moneda={sire.moneda}
        onMonedaChange={sire.setMoneda}
        busqueda={sire.busqueda}
        onBusquedaChange={sire.setBusqueda}
      />

      <SireTable
        data={sire.filteredDocs}
        isLoading={sire.isLoading}
        downloadingId={sire.downloadingId}
        onDescargarArchivos={sire.descargarArchivosFila}
        onAbrirArchivo={sire.abrirArchivoFila}
        onConvertirACompra={onConvertirACompra}
        onConciliar={onConciliar}
      />

      <SireSyncModal
        isOpen={sire.isSyncModalOpen}
        onClose={sire.cerrarSyncModal}
        syncJob={sire.syncJob}
        syncError={sire.syncError}
        periodoMMAAAA={sire.periodoMMAAAA}
      />

      <SireImportModal
        isOpen={sire.isImportModalOpen}
        onClose={() => sire.setIsImportModalOpen(false)}
        periodoMMAAAA={sire.periodoMMAAAA}
        periodoAAAAMM={sire.periodoAAAAMM}
        onSuccess={sire.fetchDocumentos}
      />
    </div>
  )
}
