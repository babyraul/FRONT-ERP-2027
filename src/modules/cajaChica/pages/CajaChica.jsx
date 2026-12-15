import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  ChevronUpDownIcon,
  LockClosedIcon,
  PlusIcon
} from '@heroicons/react/24/outline'
import PageHeader from '../../../components/ui/PageHeader.jsx'
import { DataTable } from '../../../components/ui/DataTable.jsx'
import KpiSummary from '../../../components/ui/KpiSummary.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import {
  ActionCell,
  DeleteRowButton,
  DuplicateRowButton,
  EditRowButton,
  ExportExcelButton,
  ExportPdfButton,
  PayRowButton,
  RefreshButton,
  ViewRowButton
} from '../../../components/ui/ActionButtons.jsx'
import EgresoModal from '../components/EgresoModal.jsx'
import IngresoModal from '../components/IngresoModal.jsx'
import CierreSesionModal from '../components/CierreSesionModal.jsx'
import ValesModal from '../components/ValesModal.jsx'
import RendirValeModal from '../components/RendirValeModal.jsx'
import CajaChicaActionModals from '../components/CajaChicaActionModals.jsx'
import { useCajaChica, TIPOS_REVISABLES } from '../hooks/useCajaChica.js'
import { formatearFechaHora } from '../../../utils/Operaciones.js'

export default function CajaChica() {
  const {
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
    simboloMoneda,
    otrosIngresos,
    saldoDisponibleReal,
    handleAperturar,
    handleConfirmAnular,
    getRevisionOptionsForMov,
    handleGuardarRevision,
    confirmarEnviarCompras,
    handleImprimirRendicion,
    handleExportExcel
  } = useCajaChica()

  const movimientosColumns = useMemo(
    () => [
      {
        id: 'acciones',
        header: 'Acciones',
        enableColumnFilter: false,
        enableSorting: false,
        cell: ({ row }) => {
          const m = row.original
          const opcionesRev = getRevisionOptionsForMov(m)
          const puedeAnularMov =
            canAnular &&
            m.estado === 'APROBADO' &&
            m.estado_revision !== 'REVISADO' &&
            !m.vale_id &&
            !m.compra_id &&
            !m.comprobante_id
          return (
            <ActionCell>
              {(m.foto_comprobante || m.archivo_pdf) && (
                <ViewRowButton
                  onClick={() => setSustentoTarget(m)}
                  title="Ver sustento digital"
                />
              )}
              {canEditar && opcionesRev.length > 0 && (
                <EditRowButton
                  onClick={() => abrirModalRevision(m)}
                  title="Revisar movimiento"
                />
              )}
              {canEnviarCompras &&
                m.tipo_movimiento === 'EGRESO' &&
                m.estado !== 'ANULADO' &&
                !m.compra_id &&
                (m.tipo_comprobante_id === '01' || m.tipo_comprobante_id === '03') && (
                  <DuplicateRowButton
                    onClick={() => abrirModalEnviarCompras(m)}
                    title="Enviar a Compras"
                  />
                )}
              {puedeAnularMov && (
                <DeleteRowButton
                  onClick={() => abrirModalAnularMovimiento(m)}
                  title="Anular movimiento"
                />
              )}
            </ActionCell>
          )
        }
      },
      {
        id: 'fecha',
        header: 'Fecha',
        accessorFn: (m) => m.fecha_comprobante || m.created_at || '',
        cell: ({ getValue }) => <span className=" whitespace-nowrap text-xs">{formatearFechaHora(getValue())}</span>
      },
      {
        accessorKey: 'tipo_movimiento',
        header: 'Tipo / Método',
        cell: ({ row }) => {
          const m = row.original
          const metLabel = m.metodo_pago_nombre || (['1', '01'].includes(String(m.metodo_pago_id || '1')) ? 'EFECTIVO' : m.metodo_pago_id)
          return (
            <div className="text-xs">
              <div className="font-bold">{m.tipo_movimiento}</div>
              <div className="text-[10px] text-slate-400">{metLabel}</div>
            </div>
          )
        }
      },
      {
        id: 'categoria',
        header: 'Categoría / Área',
        accessorFn: (m) => [m.categoria_nombre, m.area_destino].filter(Boolean).join(' '),
        cell: ({ row }) => {
          const m = row.original
          return (
            <div className="text-xs">
              <div>{m.categoria_nombre || '-'}</div>
              {m.area_destino && <div className="text-[11px] text-slate-400">{m.area_destino}</div>}
            </div>
          )
        }
      },
      {
        id: 'concepto',
        header: 'Concepto / Comprobante',
        accessorFn: (m) =>
          [m.concepto, m.proveedor_nombre, m.serie && m.correlativo ? `${m.serie}-${m.correlativo}` : '']
            .filter(Boolean)
            .join(' '),
        cell: ({ row }) => {
          const m = row.original
          return (
            <div className="text-xs">
              <div className="font-semibold text-slate-800 dark:text-slate-100">{m.concepto}</div>
              {(m.proveedor_nombre || m.serie) && (
                <div className="text-[11px] text-slate-500">
                  {m.proveedor_nombre || ''} {m.serie && m.correlativo ? `· ${m.serie}-${m.correlativo}` : ''}
                </div>
              )}
            </div>
          )
        }
      },
      {
        accessorKey: 'total',
        header: 'Monto',
        enableColumnFilter: false,
        meta: {
          headerClassName: 'text-right',
          cellClassName: 'text-right  font-bold whitespace-nowrap text-xs'
        },
        cell: ({ row }) => `${simboloMoneda} ${Number(row.original.total || 0).toFixed(2)}`
      },
      {
        id: 'estado',
        header: 'Revisión / Estado',
        enableColumnFilter: false,
        meta: {
          headerClassName: 'text-center',
          cellClassName: 'text-center'
        },
        cell: ({ row }) => {
          const m = row.original
          const rev = m.estado_revision || 'PENDIENTE_REVISION'
          const opcionesRev = getRevisionOptionsForMov(m)
          const puedeCambiarRev = canEditar && opcionesRev.length > 0
          const badgeClass =
            rev === 'REVISADO'
              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
              : rev === 'OBSERVADO'
                ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300'
          return (
            <div className="space-y-1">
              <div className="text-[10px] font-bold">{m.estado}</div>
              {TIPOS_REVISABLES.has(m.tipo_movimiento) && m.estado !== 'ANULADO' && (
                <>
                  {puedeCambiarRev ? (
                    <button
                      type="button"
                      onClick={() => abrirModalRevision(m)}
                      title="Clic para cambiar estado de revisión"
                      className={`inline-flex items-center gap-0.5 px-2.5 py-0.5 rounded-full border border-current/25 text-[10px] font-bold cursor-pointer hover:ring-2 hover:ring-[#01a59c]/30 transition-all ${badgeClass}`}
                    >
                      {rev}
                      <ChevronUpDownIcon className="h-3 w-3 shrink-0" />
                    </button>
                  ) : (
                    <span
                      title={
                        rev === 'REVISADO'
                          ? 'Movimiento conformado (inmutable en operación diaria)'
                          : 'Requiere permiso caja_chica.editar para revisar (R201)'
                      }
                      className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${badgeClass}`}
                    >
                      {rev}
                    </span>
                  )}
                  {m.nota_revision && (
                    <div className="text-[10px] text-slate-400 truncate max-w-[160px] mx-auto" title={m.nota_revision}>
                      {m.nota_revision}
                    </div>
                  )}
                </>
              )}
            </div>
          )
        }
      }
    ],
    [
      simboloMoneda,
      canEditar,
      canEnviarCompras,
      canAnular,
      getRevisionOptionsForMov,
      abrirModalAnularMovimiento,
      abrirModalEnviarCompras,
      abrirModalRevision,
      setSustentoTarget
    ]
  )

  const valesColumns = useMemo(
    () => [
      {
        id: 'acciones',
        header: 'Acciones',
        enableColumnFilter: false,
        enableSorting: false,
        cell: ({ row }) => {
          const v = row.original
          return (
            <ActionCell>
              {v.estado === 'ENTREGADO' && canGastar && (
                <PayRowButton
                  onClick={() => abrirFormulario('RENDIR_VALE', v)}
                  title="Rendir vale provisional"
                />
              )}
              {v.estado === 'ENTREGADO' && canAnular && (
                <DeleteRowButton
                  onClick={() => abrirModalAnularVale(v)}
                  title="Anular vale provisional"
                />
              )}
            </ActionCell>
          )
        }
      },
      {
        accessorKey: 'correlativo',
        header: 'Correlativo',
        cell: ({ getValue }) => <span className=" font-bold text-xs">{getValue()}</span>
      },
      {
        accessorKey: 'beneficiario_nombre',
        header: 'Beneficiario',
        cell: ({ getValue }) => <span className="text-xs">{getValue()}</span>
      },
      {
        accessorKey: 'concepto',
        header: 'Concepto',
        cell: ({ getValue }) => <span className="text-xs">{getValue()}</span>
      },
      {
        accessorKey: 'fecha_limite',
        header: 'Límite',
        cell: ({ getValue }) => <span className=" text-xs">{getValue()}</span>
      },
      {
        accessorKey: 'monto_entregado',
        header: 'Entregado',
        enableColumnFilter: false,
        meta: {
          headerClassName: 'text-right',
          cellClassName: 'text-right  font-bold whitespace-nowrap text-xs'
        },
        cell: ({ row }) => `${simboloMoneda} ${Number(row.original.monto_entregado || 0).toFixed(2)}`
      },
      {
        accessorKey: 'estado',
        header: 'Estado',
        enableColumnFilter: false,
        meta: {
          headerClassName: 'text-center',
          cellClassName: 'text-center font-bold text-xs'
        }
      }
    ],
    [simboloMoneda, canGastar, canAnular, abrirFormulario, abrirModalAnularVale]
  )

  const audColumns = useMemo(
    () => [
      {
        accessorKey: 'created_at',
        header: 'Fecha',
        cell: ({ getValue }) => formatearFechaHora(getValue())
      },
      { accessorKey: 'accion', header: 'Acción' },
      { accessorKey: 'usuario_nombre', header: 'Usuario' },
      {
        accessorKey: 'saldo_anterior',
        header: 'Saldo Ant.',
        cell: ({ row, getValue }) => {
          const a = row.original
          const sym = String(a.moneda_id || 'PEN').toUpperCase() === 'USD' ? 'US$' : 'S/'
          if (getValue() === null || (a.sesion_estado === 'ABIERTA' && !canVerTotales)) {
            return <span className="font-mono">••••••</span>
          }
          return <span className="font-mono">{sym} {Number(getValue() || 0).toFixed(2)}</span>
        }
      },
      {
        accessorKey: 'monto_afectado',
        header: 'Operado',
        cell: ({ row, getValue }) => {
          const sym = String(row.original.moneda_id || 'PEN').toUpperCase() === 'USD' ? 'US$' : 'S/'
          return <span className="font-mono font-bold">{sym} {Number(getValue() || 0).toFixed(2)}</span>
        }
      },
      {
        accessorKey: 'saldo_nuevo',
        header: 'Saldo Nuevo',
        cell: ({ row, getValue }) => {
          const a = row.original
          const sym = String(a.moneda_id || 'PEN').toUpperCase() === 'USD' ? 'US$' : 'S/'
          if (getValue() === null || (a.sesion_estado === 'ABIERTA' && !canVerTotales)) {
            return <span className="font-mono">••••••</span>
          }
          return <span className="font-mono">{sym} {Number(getValue() || 0).toFixed(2)}</span>
        }
      },
      { accessorKey: 'motivo', header: 'Motivo' }
    ],
    [canVerTotales]
  )

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title={
          tieneSesionAbierta && sesion
            ? `Caja Chica · ${sesion.caja_nombre || cajaActiva?.nombre || 'Sesión Activa'}`
            : 'Caja Chica (Operación Diaria)'
        }
        subtitle={
          tieneSesionAbierta && sesion
            ? `${cajaActiva?.identificador_caja || ''} · Responsable: ${sesion.usuario_nombre || '-'} · Sesión ABIERTA`
            : 'Control de sesiones, gastos menores, vales a rendir y arqueo de caja chica'
        }
        dateRange={
          tieneSesionAbierta && !hayFormularioAbierto
            ? {
              from: fechaInicio,
              to: fechaFin,
              onChange: ({ from, to }) => {
                setFechaInicio(from)
                setFechaFin(to)
              }
            }
            : undefined
        }
        actions={
          <>
            <RefreshButton onClick={handleRefresh} loading={isLoading} title="Actualizar caja chica" />
            {tieneSesionAbierta && !hayFormularioAbierto && (
              <>
                {canGastar && (
                  <>
                    <button
                      type="button"
                      onClick={() => abrirFormulario('EGRESO')}
                      className="px-3 py-2 rounded-xl text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                    >
                      + Gasto
                    </button>
                    <button
                      type="button"
                      onClick={() => abrirFormulario('VALE')}
                      className="px-3 py-2 rounded-xl text-xs font-bold bg-amber-600 text-white hover:bg-amber-700 cursor-pointer"
                    >
                      + Vale
                    </button>
                  </>
                )}
                {canReembolsar && (
                  <button
                    type="button"
                    onClick={() => abrirFormulario('INGRESO')}
                    className="px-3 py-2 rounded-xl text-xs font-bold bg-emerald-800 text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    + Ingreso
                  </button>
                )}
                <ExportExcelButton onClick={handleExportExcel} disabled={isLoading || exportando} label="Excel" />
                <ExportPdfButton
                  onClick={() => handleImprimirRendicion('A4', sesionActivaId)}
                  disabled={isLoading}
                  label="Rendición"
                />
                {canCerrar && (
                  <button
                    type="button"
                    onClick={() => abrirFormulario('CIERRE')}
                    className="btn-danger text-xs flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-2 rounded-xl shadow-xs font-semibold cursor-pointer"
                  >
                    <LockClosedIcon className="h-4 w-4" /> Cerrar Turno
                  </button>
                )}
              </>
            )}
          </>
        }
      />

      {!tieneSesionAbierta ? (
        isLoading && cajasOperativas.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200/60 dark:border-slate-800/60">
            <div className="w-8 h-8 border-4 border-[#01a59c] border-t-transparent rounded-full animate-spin" />
            <p className="mt-4 text-slate-500 font-medium text-sm">Verificando estado de tu sesión de caja chica...</p>
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="p-8 sm:p-12 text-center max-w-2xl mx-auto space-y-5">
              <div className="w-16 h-16 rounded-3xl bg-[#01a59c]/10 text-[#01a59c] flex items-center justify-center mx-auto shadow-sm border border-[#01a59c]/20">
                <LockClosedIcon className="h-8 w-8" />
              </div>

              <div className="space-y-1.5">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  No tienes una sesión de caja chica abierta
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Para registrar egresos, entregar vales provisionales, reponer fondos o realizar el arqueo es indispensable aperturar una sesión de caja chica.
                </p>
              </div>

              {cajasOperativas.length === 0 ? (
                <div className="p-4 rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/20 text-xs text-amber-800 dark:text-amber-200">
                  No tienes cajas chicas activas asignadas en esta sucursal.{' '}
                  {canAdmin ? (
                    <Link to="/cajas-chicas" className="underline font-bold">
                      Configura una en Gestión → Cajas Chicas
                    </Link>
                  ) : (
                    'Solicita el alta a Administración (Manager).'
                  )}
                </div>
              ) : (
                <div className="space-y-4 max-w-md mx-auto pt-1">
                  {cajasOperativas.length > 1 && (
                    <div className="text-left">
                      <SearchableSelect
                        label="Seleccionar Caja Chica *"
                        options={cajaAperturaOptions}
                        value={cajaAperturaId}
                        onChange={(v) => setCajaAperturaId(v || '')}
                        allowEmpty={false}
                      />
                    </div>
                  )}

                  {cajaParaAperturar && (
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between gap-3">
                      <div className="text-left min-w-0">
                        <div className=" font-bold text-[#01a59c]">{cajaParaAperturar.identificador_caja}</div>
                        <div className="font-bold text-slate-900 dark:text-white truncate">{cajaParaAperturar.nombre}</div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[11px] text-slate-400">Saldo Disponible</div>
                        <div className="font-mono font-bold text-sm text-slate-900 dark:text-white">
                          {canVerTotales && cajaParaAperturar.monto_actual !== null
                            ? `${cajaParaAperturar.moneda_id === 'USD' ? 'US$' : 'S/'} ${Number(cajaParaAperturar.monto_actual || 0).toFixed(2)}`
                            : '••••••'}
                        </div>
                      </div>
                    </div>
                  )}

                  {canAperturar ? (
                    <button
                      type="button"
                      disabled={isAperturando || !cajaParaAperturar}
                      onClick={() => handleAperturar(cajaParaAperturar)}
                      className="py-3 px-6 text-sm font-bold flex items-center gap-2 mx-auto rounded-xl bg-[#01a59c] hover:bg-[#018e86] text-white shadow-md shadow-[#01a59c]/20 cursor-pointer disabled:opacity-50"
                    >
                      <PlusIcon className="h-5 w-5" />
                      {isAperturando ? 'Aperturando Sesión...' : 'Aperturar Sesión Ahora'}
                    </button>
                  ) : (
                    <p className="text-xs text-amber-600 dark:text-amber-400 font-medium">
                      Tu perfil no cuenta con el permiso <code className="">caja_chica.aperturar</code>.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        )
      ) : hayFormularioAbierto ? (
        <>
          {movModalModo === 'EGRESO' && sesion && (
            <EgresoModal
              isOpen
              onClose={() => setMovModalModo(null)}
              sesion={sesion}
              caja={cajaActiva}
              saldosPorMetodo={saldosPorMetodo}
              puedeVerTotales={puedeVerTotalesEfectivo}
              onSuccess={loadData}
              variant="inline"
            />
          )}

          {movModalModo === 'INGRESO' && sesion && (
            <IngresoModal
              isOpen
              onClose={() => setMovModalModo(null)}
              sesion={sesion}
              caja={cajaActiva}
              saldosPorMetodo={saldosPorMetodo}
              puedeVerTotales={puedeVerTotalesEfectivo}
              onSuccess={loadData}
              variant="inline"
            />
          )}

          {isCierreOpen && sesion && (
            <CierreSesionModal
              isOpen={isCierreOpen}
              onClose={() => setIsCierreOpen(false)}
              sesion={sesion}
              caja={cajaActiva}
              saldosPorMetodo={saldosPorMetodo}
              movimientos={movimientos}
              montoValesPendientes={valesPendientes}
              valesPendientesCount={valesPendientesCount}
              puedeVerTotalesProp={puedeVerTotalesEfectivo}
              onSuccess={loadData}
              variant="inline"
            />
          )}

          {isValeOpen && sesion && (
            <ValesModal
              isOpen={isValeOpen}
              onClose={() => setIsValeOpen(false)}
              sesion={sesion}
              caja={cajaActiva}
              efectivoDisponible={efectivoDisponible}
              puedeVerTotales={puedeVerTotalesEfectivo}
              onSuccess={loadData}
              variant="inline"
            />
          )}

          {rendirValeTarget && (
            <RendirValeModal
              isOpen={Boolean(rendirValeTarget)}
              onClose={() => setRendirValeTarget(null)}
              vale={rendirValeTarget}
              caja={cajaActiva}
              onSuccess={loadData}
              variant="inline"
            />
          )}
        </>
      ) : (
        <>
          <KpiSummary
            items={[
              {
                label: 'Saldo Inicial',
                value: puedeVerTotalesEfectivo && sesion?.monto_inicial !== null ? Number(sesion?.monto_inicial || 0) : '••••••',
                currency: puedeVerTotalesEfectivo && sesion?.monto_inicial !== null,
                prefix: puedeVerTotalesEfectivo && sesion?.monto_inicial !== null ? simboloMoneda : undefined,
                tone: 'default'
              },
              {
                label: 'Ingresos',
                value: puedeVerTotalesEfectivo ? Number(sesion?.monto_reembolsado || 0) + otrosIngresos : '••••••',
                currency: puedeVerTotalesEfectivo,
                prefix: puedeVerTotalesEfectivo ? simboloMoneda : undefined,
                tone: 'teal'
              },
              {
                label: 'Egresos',
                value: Number(sesion?.monto_gastado || 0),
                currency: true,
                prefix: simboloMoneda,
                tone: 'danger'
              },
              {
                label: 'Vales Por Rendir',
                value: valesPendientes,
                currency: true,
                prefix: simboloMoneda,
                tone: 'muted'
              },
              {
                label: 'Saldo Disponible',
                value: puedeVerTotalesEfectivo ? saldoDisponibleReal : '••••••',
                currency: puedeVerTotalesEfectivo,
                prefix: puedeVerTotalesEfectivo ? simboloMoneda : undefined,
                tone: 'teal'
              }
            ]}
          />

          {saldosPorMetodo.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-slate-600 dark:text-slate-300">
              <span className="font-semibold text-slate-400">Sub-saldos por método:</span>
              {saldosPorMetodo.map((s) => (
                <span key={s.metodo_pago_id} className="inline-flex items-center gap-1.5 font-mono">
                  <span className="font-sans font-bold text-slate-700 dark:text-slate-200">{s.metodo_nombre}:</span>
                  <span className="font-bold text-[#01a59c]">
                    {puedeVerTotalesEfectivo && s.saldo_actual !== null
                      ? `${simboloMoneda} ${Number(s.saldo_actual || 0).toFixed(2)}`
                      : '••••••'}
                  </span>
                </span>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'movimientos', label: `Movimientos (${movimientos.length})` },
                { id: 'vales', label: `Vales (${vales.length})` },
                { id: 'auditoria', label: `Auditoría (${auditoria.length})` }
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer transition-colors ${tab === t.id
                    ? 'bg-[#01a59c] text-white'
                    : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            {canAdmin && (
              <Link
                to="/cajas-chicas"
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
              >
                Administrar en Manager
              </Link>
            )}
          </div>

          {tab === 'movimientos' && (
            <DataTable
              data={movimientos}
              columns={movimientosColumns}
              pagination={true}
              loading={isLoading}
              emptyMessage="Sin movimientos registrados en esta sesión."
              getRowClassName={(m) => (m.estado === 'ANULADO' ? 'opacity-50 line-through' : '')}
            />
          )}

          {tab === 'vales' && (
            <DataTable
              data={vales}
              columns={valesColumns}
              pagination={true}
              loading={isLoading}
              emptyMessage="Sin vales provisionales en esta sesión."
            />
          )}

          {tab === 'auditoria' && <DataTable data={auditoria} columns={audColumns} pagination={true} loading={isLoading} />}

          {totales.length > 0 && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs">
              <span className="font-bold block mb-1">Totales de Cierre / Arqueo ({arqueos.length} denominaciones):</span>
              {totales.map((t) => (
                <div key={t.id} className="flex flex-wrap gap-4 ">
                  <span>Sistema: {simboloMoneda} {Number(t.monto_sistema || 0).toFixed(2)}</span>
                  <span>Declarado: {simboloMoneda} {Number(t.monto_declarado || 0).toFixed(2)}</span>
                  <span>Diferencia: {simboloMoneda} {Number(t.diferencia || 0).toFixed(2)}</span>
                  {t.resolucion_diferencia && <span>Resolución: {t.resolucion_diferencia}</span>}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      <CajaChicaActionModals
        user={user}
        canAutoAprobarRevision={canAutoAprobarRevision}
        simboloMoneda={simboloMoneda}
        anularTarget={anularTarget}
        anularValeTarget={anularValeTarget}
        onCloseAnular={cerrarModalAnular}
        motivoAnulacion={motivoAnulacion}
        setMotivoAnulacion={setMotivoAnulacion}
        handleConfirmAnular={handleConfirmAnular}
        anulando={anulando}
        revisionTarget={revisionTarget}
        onCloseRevision={() => setRevisionTarget(null)}
        getRevisionOptionsForMov={getRevisionOptionsForMov}
        estadoRevision={estadoRevision}
        setEstadoRevision={setEstadoRevision}
        notaRevision={notaRevision}
        setNotaRevision={setNotaRevision}
        handleGuardarRevision={handleGuardarRevision}
        revisando={revisando}
        enviarComprasTarget={enviarComprasTarget}
        onCloseEnviarCompras={() => setEnviarComprasTarget(null)}
        confirmarEnviarCompras={confirmarEnviarCompras}
        enviandoCompras={enviandoCompras}
        sustentoTarget={sustentoTarget}
        onCloseSustento={() => setSustentoTarget(null)}
      />
    </div>
  )
}
