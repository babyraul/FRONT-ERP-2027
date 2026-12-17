import { useMemo } from 'react'
import { FileText, FileCode2, CloudDownload, Loader2, CheckCircle2, Clock, ArrowRightCircle, Link2 } from 'lucide-react'
import { DataTable } from '../../../components/ui/DataTable.jsx'
import Can from '../../../components/ui/Can.jsx'
import { getTipoComprobanteMeta, formatMoney } from '../utils/sireHelpers.js'
import { formatearFechaHora } from '../../../utils/Operaciones.js'

export default function SireTable({
  data = [],
  isLoading = false,
  downloadingId = null,
  onDescargarArchivos,
  onAbrirArchivo,
  onConvertirACompra,
  onConciliar,
}) {
  const columns = useMemo(() => {
    const leadingCols = []

    if (onConvertirACompra || onConciliar) {
      leadingCols.push({
        id: 'acciones_compras',
        header: 'Acciones',
        enableColumnFilter: false,
        enableSorting: false,
        cell: ({ row }) => {
          const d = row.original || {}
          if (d.estado_reconciliacion === 'CONCILIADO') {
            return <span className="text-[11px] font-semibold text-teal-600 dark:text-teal-400">Conciliado</span>
          }
          return (
            <div className="flex items-center gap-1.5">
              {onConvertirACompra && (
                <Can I="sire_sync" a="listcompras">
                  <Can I="crear" a="listcompras">
                    <button
                      type="button"
                      onClick={() => onConvertirACompra(d)}
                      title="Extraer XML y convertir propuesta SIRE a Compra"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-teal-50 dark:bg-teal-900/30 text-[#01a59c] text-[11px] font-bold hover:bg-teal-100 cursor-pointer"
                    >
                      <ArrowRightCircle className="w-3.5 h-3.5" />
                      Convertir
                    </button>
                  </Can>
                </Can>
              )}
              {onConciliar && (
                <Can I="sire_sync" a="listcompras">
                  <button
                    type="button"
                    onClick={() => onConciliar(d)}
                    title="Conciliar con compra existente"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-50 dark:bg-sky-900/30 text-sky-600 dark:text-sky-300 text-[11px] font-bold hover:bg-sky-100 cursor-pointer"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    Conciliar
                  </button>
                </Can>
              )}
            </div>
          )
        },
      })
    }

    leadingCols.push({
      id: 'archivos_sunat',
      header: 'Archivos SUNAT',
      enableColumnFilter: false,
      enableSorting: false,
      cell: ({ row }) => {
        const doc = row.original || {}
        const hasPdf = Boolean(doc.archivo_pdf)
        const hasXml = Boolean(doc.archivo_xml)
        const isRowLoading = downloadingId === doc.id

        return (
          <div className="flex items-center gap-1.5">
            {hasPdf && (
              <button
                type="button"
                onClick={() => onAbrirArchivo?.(doc, 'pdf')}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-300 cursor-pointer"
                title="Abrir PDF"
              >
                <FileText className="w-3.5 h-3.5" />
                PDF
              </button>
            )}
            {hasXml && (
              <button
                type="button"
                onClick={() => onAbrirArchivo?.(doc, 'xml')}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-teal-50 text-teal-700 hover:bg-teal-100 dark:bg-teal-950/40 dark:text-teal-300 cursor-pointer"
                title="Descargar XML"
              >
                <FileCode2 className="w-3.5 h-3.5" />
                XML
              </button>
            )}
            {(!hasPdf || !hasXml) && (
              <Can I="sire_sync" a="listcompras">
                <button
                  type="button"
                  disabled={isRowLoading}
                  onClick={() => onDescargarArchivos?.(doc.id)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:border-[#01a59c] hover:text-[#01a59c] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                >
                  {isRowLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Consultando...
                    </>
                  ) : (
                    <>
                      <CloudDownload className="w-3.5 h-3.5" />
                      Traer de SUNAT
                    </>
                  )}
                </button>
              </Can>
            )}
          </div>
        )
      },
    })

    const dataCols = [
      {
        accessorKey: 'tipo_comprobante',
        header: 'Tipo Cmp.',
        cell: ({ row }) => {
          const meta = getTipoComprobanteMeta(row.original?.tipo_comprobante)
          return (
            <span className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-bold ${meta.badgeClass}`}>
              {meta.code} · {meta.label}
            </span>
          )
        },
      },
      {
        id: 'comprobante',
        header: 'Serie - Correlativo',
        accessorFn: (row) => `${row?.serie || ''}-${row?.correlativo || ''}`,
        cell: ({ row }) => {
          const d = row.original || {}
          return (
            <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-100">
              {d.serie || '-'}-{d.correlativo || '-'}
            </span>
          )
        },
      },
      {
        accessorKey: 'fecha_emision',
        header: 'F. Emisión',
        cell: ({ row }) => (
          <span className="text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
            {row.original?.fecha_emision ? formatearFechaHora(row.original.fecha_emision) : '-'}
          </span>
        ),
      },
      {
        id: 'proveedor',
        header: 'Proveedor / RUC',
        accessorFn: (row) => `${row?.proveedor_nombre || ''} ${row?.proveedor_ruc || ''}`,
        cell: ({ row }) => {
          const d = row.original || {}
          return (
            <div className="min-w-[180px] max-w-[260px]">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {d.proveedor_nombre || 'PROVEEDOR SIRE'}
                </span>
                {d.aplica_detraccion && (
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-black bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                    SPOT {Number(d.tasa_detraccion || 0)}%
                  </span>
                )}
              </div>
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                RUC: {d.proveedor_ruc || '-'}
              </div>
            </div>
          )
        },
      },
      {
        accessorKey: 'moneda',
        header: 'Moneda',
        cell: ({ row }) => (
          <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
            {row.original?.moneda || 'PEN'}
          </span>
        ),
      },
      {
        accessorKey: 'monto_neto',
        header: 'Neto',
        cell: ({ row }) => (
          <span className="text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-200 whitespace-nowrap">
            {formatMoney(row.original?.monto_neto, row.original?.moneda)}
          </span>
        ),
      },
      {
        accessorKey: 'monto_igv',
        header: 'IGV',
        cell: ({ row }) => (
          <span className="text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
            {formatMoney(row.original?.monto_igv, row.original?.moneda)}
          </span>
        ),
      },
      {
        id: 'detraccion',
        header: 'Detracción',
        cell: ({ row }) => {
          const d = row.original || {}
          if (!d.aplica_detraccion) {
            return <span className="text-xs text-slate-400">-</span>
          }
          return (
            <span className="text-xs font-bold tabular-nums text-amber-700 dark:text-amber-300 whitespace-nowrap">
              {formatMoney(d.monto_detraccion, d.moneda)}
            </span>
          )
        },
      },
      {
        accessorKey: 'monto_total',
        header: 'Monto Total',
        cell: ({ row }) => (
          <span className="text-xs font-black tabular-nums text-slate-900 dark:text-white whitespace-nowrap">
            {formatMoney(row.original?.monto_total, row.original?.moneda)}
          </span>
        ),
      },
      {
        accessorKey: 'estado_reconciliacion',
        header: 'Estado',
        cell: ({ row }) => {
          const estado = row.original?.estado_reconciliacion || 'PENDIENTE'
          const ok = estado === 'CONCILIADO'
          return (
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold ${
                ok
                  ? 'bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300'
                  : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {ok ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
              {estado}
            </span>
          )
        },
      },
    ]

    return [...leadingCols, ...dataCols]
  }, [downloadingId, onDescargarArchivos, onAbrirArchivo, onConvertirACompra, onConciliar])

  return (
    <DataTable
      data={data}
      columns={columns}
      loading={isLoading}
      emptyMessage="No se encontraron comprobantes SIRE para el período y filtros seleccionados."
    />
  )
}
