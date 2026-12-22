import { useMemo } from 'react'
import {
  PlusIcon,
  LockOpenIcon,
  LockClosedIcon,
  ArrowTrendingUpIcon,
  ShoppingBagIcon,
  ClipboardDocumentListIcon,
  CheckCircleIcon,
  ArrowPathIcon
} from '@heroicons/react/24/outline'
import AperturaTurnoModal from '../components/AperturaTurnoModal.jsx'
import CierreTurnoModal from '../components/CierreTurnoModal.jsx'
import MovimientoModal from '../components/MovimientoModal.jsx'
import AnularMovimientoModal from '../components/AnularMovimientoModal.jsx'
import KpiSummary from '../../../components/ui/KpiSummary.jsx'
import { DataTable } from '../../../components/ui/DataTable.jsx'
import Modal from '../../../components/ui/Modal.jsx'
import Can from '../../../components/ui/Can.jsx'
import PageHeader from '../../../components/ui/PageHeader.jsx'
import {
  ActionCell,
  DeleteRowButton,
  NewButton,
  PrintRowButton,
  RefreshButton,
  ToolbarActionButton,
  ViewRowButton
} from '../../../components/ui/ActionButtons.jsx'
import { imprimirTicketMovimiento } from '../../../utils/ticketPrint.js'
import { formatearFechaHora, formatearMoneda } from '../../../utils/Operaciones.js'
import { useCajaTurno } from '../hooks/useCajaTurno.js'

export default function Caja() {
  const {
    user,
    puedeVerTotales,
    puedeAperturarCaja,
    puedeListarCajasAbiertas,
    puedeAnularMovimiento,
    puedeVerAuditoria,
    turnoActivo,
    cajasConfiguradas,
    cajasAbiertasOtros,
    metodosPago,
    movimientosTurno,
    ventasTurno,
    auditoriaTurno,
    isLoading,
    handleRefresh,
    activeTab,
    setActiveTab,
    isAperturaOpen,
    setAperturaOpen,
    isCierreOpen,
    setCierreOpen,
    isMovimientoOpen,
    setMovimientoOpen,
    isProcessing,
    loadingOverlay,
    showReloadModal,
    setShowReloadModal,
    anularTarget,
    motivoAnulacion,
    setMotivoAnulacion,
    anulando,
    abrirApertura,
    abrirMovimiento,
    abrirCierre,
    abrirModalAnular,
    cerrarModalAnular,
    expandedMovimientoId,
    arqueosMap,
    loadingArqueoId,
    toggleVerArqueo,
    handleSaveApertura,
    handleSaveCierre,
    handleSaveMovimiento,
    handleConfirmAnular,
    totalEfectivoSistema,
    totalVentasMonto
  } = useCajaTurno()

  const movimientosColumns = useMemo(
    () => [
      {
        id: 'acciones',
        header: 'Acciones',
        enableSorting: false,
        cell: ({ row }) => {
          const m = row.original
          return (
            <ActionCell align="left">
              <ViewRowButton
                onClick={() => toggleVerArqueo(m.id)}
                title="Ver desglose del arqueo"
              />
              <PrintRowButton
                onClick={() => {
                  const infoEmpresa = {
                    razon_social: user?.empresa_nombre || user?.active_acceso?.empresa_nombre || 'EMPRESA',
                    ruc: user?.empresa_ruc || user?.active_acceso?.empresa_ruc || '',
                    direccion: user?.sucursal_direccion || user?.active_acceso?.sucursal_nombre || '',
                    identificador_caja: turnoActivo?.identificador_caja
                  }
                  imprimirTicketMovimiento(m, infoEmpresa)
                }}
                title="Reimprimir Ticket 80mm"
              />
              {puedeAnularMovimiento && m.estado !== 'ANULADO' && (
                <DeleteRowButton
                  onClick={() => abrirModalAnular(m)}
                  title="Anular movimiento"
                />
              )}
            </ActionCell>
          )
        }
      },
      {
        accessorKey: 'created_at',
        header: 'Fecha',
        cell: ({ getValue }) => <span className="text-xs text-slate-600 dark:text-slate-300">{formatearFechaHora(getValue())}</span>
      },
      {
        accessorKey: 'tipo_movimiento',
        header: 'Tipo',
        cell: ({ getValue }) => {
          const tipo = getValue()
          return (
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${tipo === 'INGRESO'
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                : 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                }`}
            >
              {tipo}
            </span>
          )
        }
      },
      {
        accessorKey: 'concepto',
        header: 'Concepto',
        cell: ({ row }) => {
          const m = row.original
          return (
            <div className="text-xs">
              <p className="font-bold text-slate-900 dark:text-white">{m.concepto}</p>
              {m.observacion && <p className="text-[11px] text-slate-500">{m.observacion}</p>}
              {m.motivo_anulacion && <p className="text-[11px] text-rose-500">Anulación: {m.motivo_anulacion}</p>}
            </div>
          )
        }
      },
      {
        accessorKey: 'usuario_nombre',
        header: 'Usuario',
        cell: ({ getValue }) => <span className="text-xs">{getValue() || 'Usuario'}</span>
      },
      {
        accessorKey: 'estado',
        header: 'Estado',
        cell: ({ getValue }) => {
          const est = getValue() || 'APROBADO'
          return (
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${est === 'ANULADO'
                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                }`}
            >
              {est}
            </span>
          )
        }
      },
      {
        accessorKey: 'monto_total',
        header: 'Monto',
        headerClassName: 'text-right',
        cellClassName: 'text-right font-black text-xs',
        cell: ({ row }) => {
          const m = row.original
          return (
            <span className={m.tipo_movimiento === 'INGRESO' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
              {m.tipo_movimiento === 'INGRESO' ? '+' : '-'} {formatearMoneda(m.monto_total, { withSymbol: true })}
            </span>
          )
        }
      }
    ],
    [puedeAnularMovimiento, turnoActivo?.identificador_caja, user, toggleVerArqueo, abrirModalAnular]
  )

  const ventasColumns = useMemo(
    () => [
      {
        id: 'comprobante',
        header: 'Comprobante',
        cell: ({ row }) => {
          const v = row.original
          return (
            <span className="font-bold text-sm dark:text-blue-400">
              {v.serie}-{String(v.correlativo || 0).padStart(8, '0')}
            </span>
          )
        }
      },
      {
        id: 'tipo_comprobante',
        header: 'Tipo de Comprobante',
        cell: ({ row }) => {
          const v = row.original
          const fallbackMap = {
            '01': 'Factura Electrónica',
            '03': 'Boleta de Venta',
            '07': 'Nota de Crédito',
            '08': 'Nota de Débito',
            VL: 'Vale / Nota de Venta',
            '00': 'Otros'
          }
          const nombre = v.tipo_comprobante_nombre || fallbackMap[String(v.tipo_comprobante_id || '').toUpperCase()] || v.tipo_comprobante_id || '-'
          return (
            <span className="px-2 py-0.5 text-xs rounded-md font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
              {nombre}
            </span>
          )
        }
      },
      {
        accessorKey: 'estado',
        header: 'Estado',
        cell: ({ getValue }) => {
          const est = String(getValue() || 'EMITIDO').toUpperCase()
          return (
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${est === 'ANULADO'
                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                }`}
            >
              {est}
            </span>
          )
        }
      },
      {
        accessorKey: 'fecha_emision',
        header: 'Fecha',
        cell: ({ getValue }) => <span className="text-xs text-slate-500">{formatearFechaHora(getValue(), '')}</span>
      },
      {
        accessorKey: 'total_venta',
        header: 'Total',
        headerClassName: 'text-right',
        cellClassName: 'text-right font-bold text-xs',
        cell: ({ getValue }) => formatearMoneda(getValue(), { withSymbol: true })
      }
    ],
    []
  )

  const audColumns = useMemo(
    () => [
      {
        accessorKey: 'created_at',
        header: 'Fecha',
        cell: ({ getValue }) => <span className="text-xs text-slate-500">{formatearFechaHora(getValue())}</span>
      },
      {
        accessorKey: 'accion',
        header: 'Acción',
        cell: ({ getValue }) => (
          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10px] font-bold">
            {getValue()}
          </span>
        )
      },
      {
        accessorKey: 'usuario_nombre',
        header: 'Usuario',
        cell: ({ getValue }) => <span className="text-xs">{getValue() || 'Usuario'}</span>
      },
      {
        accessorKey: 'motivo',
        header: 'Motivo',
        cell: ({ getValue }) => <span className="text-xs">{getValue() || '-'}</span>
      },
      {
        accessorKey: 'saldo_anterior',
        header: 'Saldo Ant.',
        headerClassName: 'text-right',
        cellClassName: 'text-right text-xs',
        cell: ({ getValue }) =>
          getValue() === null || getValue() === undefined ? '••••••' : formatearMoneda(getValue(), { withSymbol: true })
      },
      {
        accessorKey: 'monto_afectado',
        header: 'Operado',
        headerClassName: 'text-right',
        cellClassName: 'text-right font-bold text-xs',
        cell: ({ getValue }) => formatearMoneda(getValue(), { withSymbol: true })
      },
      {
        accessorKey: 'saldo_nuevo',
        header: 'Saldo Nuevo',
        headerClassName: 'text-right',
        cellClassName: 'text-right font-bold text-xs',
        cell: ({ getValue }) =>
          getValue() === null || getValue() === undefined ? '••••••' : formatearMoneda(getValue(), { withSymbol: true })
      }
    ],
    []
  )

  const arqSeleccionado = expandedMovimientoId ? arqueosMap[expandedMovimientoId] : null

  return (
    <div className="space-y-6 p-6 mx-auto">
      <PageHeader
        title="Gestión de Caja"
        actions={
          showReloadModal ? null : (
          <div className="flex items-center gap-2">
            <RefreshButton
              onClick={handleRefresh}
              loading={isLoading}
              title="Actualizar estado de caja"
            />

            {turnoActivo ? (
              <>
                <NewButton
                  onClick={abrirMovimiento}
                  label="Nuevo Movimiento"
                  title="Registrar entrada o retiro de dinero en gaveta"
                />

                <Can I="editar" a="cajas">
                  <ToolbarActionButton
                    variant="danger"
                    icon={LockClosedIcon}
                    onClick={abrirCierre}
                    label="Cerrar Turno"
                    title="Realizar arqueo y cierre de turno"
                  />
                </Can>
              </>
            ) : (
              !isAperturaOpen && puedeAperturarCaja && (
                <NewButton
                  onClick={abrirApertura}
                  label="Aperturar Turno"
                  title="Aperturar turno de caja"
                />
              )
            )}
          </div>
          )
        }
      />

      {showReloadModal ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="flex flex-col items-center justify-center py-16 px-4 text-center max-w-md mx-auto space-y-5">
            <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircleIcon className="h-10 w-10" />
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Caja cerrada correctamente
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                El cierre de turno finalizó con éxito y se envió a imprimir el comprobante de cierre. Para continuar operando en el sistema es obligatorio recargar la página.
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn-primary py-2.5 px-6 text-sm font-bold flex items-center gap-2 rounded-xl shadow-md shadow-blue-500/20 cursor-pointer"
            >
              <ArrowPathIcon className="h-5 w-5" />
              Recargar página
            </button>
          </div>
        </div>
      ) : isLoading ? (
        <div className="flex flex-col items-center justify-center h-64 bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200/60 dark:border-slate-800/60">
          <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="mt-4 text-slate-500 font-medium">Verificando estado de tu turno...</p>
        </div>
      ) : turnoActivo ? (
        isCierreOpen ? (
          <CierreTurnoModal
            isOpen={isCierreOpen}
            onClose={() => setCierreOpen(false)}
            onSave={handleSaveCierre}
            turno={turnoActivo}
            metodosPago={metodosPago}
            isProcessing={isProcessing}
            variant="inline"
          />
        ) : (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl p-5 shadow-sm">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-500/20 shrink-0">
                  <LockOpenIcon className="h-7 w-7" />
                </div>
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-extrabold text-slate-900 dark:text-white text-lg">
                      Turno Activo: {turnoActivo.identificador_caja}
                    </span>
                    <span className="badge-green text-xs">Abierto</span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-2">
                    <span>Apertura: {formatearFechaHora(turnoActivo.fecha_apertura)}</span>
                    <span>•</span>
                    <span>Cajero: <strong>{turnoActivo.usuario_nombre || user?.nombre || 'Usuario'}</strong></span>
                  </p>
                </div>
              </div>
            </div>
          </div>

          <KpiSummary
            items={[
              {
                label: 'Efectivo en Caja',
                value: puedeVerTotales ? totalEfectivoSistema : '••••••',
                currency: puedeVerTotales,
                tone: 'default'
              },
              {
                label: 'Ventas del Turno',
                value: puedeVerTotales ? totalVentasMonto : '••••••',
                currency: puedeVerTotales,
                tone: 'teal'
              },
              {
                label: 'Comprobantes Emitidos',
                value: ventasTurno.length,
                suffix: 'tickets',
                tone: 'muted'
              }
            ]}
          />

          {isMovimientoOpen ? (
            <MovimientoModal
              isOpen={isMovimientoOpen}
              onClose={() => setMovimientoOpen(false)}
              onSave={handleSaveMovimiento}
              turno={turnoActivo}
              saldoDisponible={totalEfectivoSistema}
              isProcessing={isProcessing}
              variant="inline"
            />
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2 text-sm">
                {[
                  { id: 'movimientos', label: `Movimientos de Gaveta (${movimientosTurno.length})`, icon: ArrowTrendingUpIcon },
                  { id: 'ventas', label: `Comprobantes del Turno (${ventasTurno.length})`, icon: ShoppingBagIcon },
                  ...(puedeVerAuditoria
                    ? [{ id: 'auditoria', label: `Auditoría (${auditoriaTurno.length})`, icon: ClipboardDocumentListIcon }]
                    : []),
                  ...(puedeListarCajasAbiertas
                    ? [{ id: 'cajas_abiertas', label: `Cajas Abiertas (${cajasAbiertasOtros.length})`, icon: LockOpenIcon }]
                    : [])
                ].map((t) => {
                  const Icon = t.icon
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTab(t.id)}
                      className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer transition-colors flex items-center gap-1.5 ${activeTab === t.id
                        ? 'bg-[#01a59c] text-white'
                        : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                    >
                      <Icon className="h-4 w-4" />
                      {t.label}
                    </button>
                  )
                })}
              </div>

              {activeTab === 'movimientos' && (
                <DataTable
                  data={movimientosTurno}
                  columns={movimientosColumns}
                  pagination={true}
                  loading={isLoading}
                  emptyMessage="No hay movimientos manuales registrados en este turno."
                  getRowClassName={(m) => (m.estado === 'ANULADO' ? 'opacity-50 line-through' : '')}
                />
              )}

              {activeTab === 'ventas' && (
                <DataTable
                  data={ventasTurno}
                  columns={ventasColumns}
                  pagination={true}
                  loading={isLoading}
                  emptyMessage="Aún no se han emitido comprobantes en este turno."
                  getRowClassName={(v) => (String(v.estado || '').toUpperCase() === 'ANULADO' ? 'opacity-50 line-through' : '')}
                />
              )}

              {activeTab === 'auditoria' && puedeVerAuditoria && (
                <DataTable
                  data={auditoriaTurno}
                  columns={audColumns}
                  pagination={true}
                  loading={isLoading}
                  emptyMessage="Sin eventos de auditoría registrados en este turno."
                />
              )}

              {activeTab === 'cajas_abiertas' && puedeListarCajasAbiertas && (
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <LockOpenIcon className="h-5 w-5 text-[#01a59c]" />
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        Cajas Abiertas en esta Sucursal
                      </h3>
                    </div>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {cajasAbiertasOtros.length} {cajasAbiertasOtros.length === 1 ? 'sesión' : 'sesiones'}
                    </span>
                  </div>

                  {cajasAbiertasOtros.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      No hay otras cajas abiertas en esta sucursal.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {cajasAbiertasOtros.map((sesion) => (
                        <div
                          key={sesion.id}
                          className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-xs"
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                            <span className="font-bold text-slate-900 dark:text-white">
                              {sesion.identificador_caja}
                            </span>
                            <span className="text-slate-400">•</span>
                            <span className="text-slate-600 dark:text-slate-300">
                              {sesion.usuario_nombre || sesion.usuario || 'Usuario'}
                            </span>
                          </div>
                          <span className="text-slate-500 dark:text-slate-400">
                            Apertura: {formatearFechaHora(sesion.fecha_apertura)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
        )
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden transition-all duration-300">
          {isAperturaOpen ? (
            <AperturaTurnoModal
              isOpen={isAperturaOpen}
              onClose={() => setAperturaOpen(false)}
              onSave={handleSaveApertura}
              cajasConfiguradas={cajasConfiguradas}
              metodosPago={metodosPago}
              isProcessing={isProcessing}
              variant="inline"
            />
          ) : (
            <div className="p-8 sm:p-12 text-center max-w-2xl mx-auto space-y-5 transition-all duration-300 ease-in-out opacity-100 translate-y-0">
              <div className="w-16 h-16 rounded-3xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto shadow-sm border border-blue-100 dark:border-blue-900/40">
                <LockClosedIcon className="h-8 w-8" />
              </div>

              <div className="space-y-1.5">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  No tienes un turno de caja abierto
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Para poder emitir comprobantes y cobrar ventas es indispensable contar con una sesión de caja activa.
                </p>
              </div>

              <div className="pt-2">
                {puedeAperturarCaja ? (
                  <button
                    onClick={abrirApertura}
                    className="btn-primary py-3 px-6 text-sm font-bold flex items-center gap-2 mx-auto rounded-xl shadow-md shadow-blue-500/20 cursor-pointer"
                  >
                    <PlusIcon className="h-5 w-5" /> Aperturar Mi Turno Ahora
                  </button>
                ) : (
                  <p className="text-xs font-medium text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 rounded-xl px-4 py-2.5 inline-block">
                    No cuentas con el permiso para aperturar caja. Solicita autorización a un administrador.
                  </p>
                )}
              </div>

              {cajasConfiguradas.length > 0 && (
                <p className="text-xs text-slate-400 pt-2">
                  {cajasConfiguradas.filter((c) => c.disponible !== false).length} de {cajasConfiguradas.length} cajas físicas disponibles en esta sucursal.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {expandedMovimientoId && (
        <Modal
          isOpen={Boolean(expandedMovimientoId)}
          onClose={() => toggleVerArqueo(expandedMovimientoId)}
          variant="modal"
          size="md"
          title="Desglose de Efectivo por Denominación"
          hideConfirm={true}
          cancelText="Cerrar"
        >
          {loadingArqueoId === expandedMovimientoId ? (
            <div className="text-center py-4 text-xs text-slate-400">Cargando desglose de arqueo...</div>
          ) : arqSeleccionado ? (
            <div className="space-y-3 text-xs">
              <div className="flex justify-between font-bold text-slate-700 dark:text-slate-200">
                <span>Subtotal registrado</span>
                <span>{formatearMoneda(arqSeleccionado.subtotal, { withSymbol: true })}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: 'S/ 200', cant: arqSeleccionado.billete_200, val: 200 },
                  { label: 'S/ 100', cant: arqSeleccionado.billete_100, val: 100 },
                  { label: 'S/ 50', cant: arqSeleccionado.billete_50, val: 50 },
                  { label: 'S/ 20', cant: arqSeleccionado.billete_20, val: 20 },
                  { label: 'S/ 10', cant: arqSeleccionado.billete_10, val: 10 },
                  { label: 'S/ 5.00', cant: arqSeleccionado.moneda_5, val: 5 },
                  { label: 'S/ 2.00', cant: arqSeleccionado.moneda_2, val: 2 },
                  { label: 'S/ 1.00', cant: arqSeleccionado.moneda_1, val: 1 },
                  { label: 'S/ 0.50', cant: arqSeleccionado.moneda_050, val: 0.5 },
                  { label: 'S/ 0.20', cant: arqSeleccionado.moneda_020, val: 0.2 },
                  { label: 'S/ 0.10', cant: arqSeleccionado.moneda_010, val: 0.1 }
                ]
                  .filter((i) => Number(i.cant || 0) > 0)
                  .map((i) => (
                    <div key={i.label} className="flex justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-800">
                      <span>{i.label} (x{i.cant})</span>
                      <span className="font-bold">{formatearMoneda(i.cant * i.val, { withSymbol: true })}</span>
                    </div>
                  ))}
              </div>
            </div>
          ) : (
            <div className="text-center py-4 text-xs text-slate-400">No se encontró registro de arqueo.</div>
          )}
        </Modal>
      )}

      <AnularMovimientoModal
        isOpen={Boolean(anularTarget)}
        onClose={cerrarModalAnular}
        movimiento={anularTarget}
        motivo={motivoAnulacion}
        onMotivoChange={setMotivoAnulacion}
        onConfirm={handleConfirmAnular}
        isProcessing={anulando}
        identificadorCaja={turnoActivo?.identificador_caja}
      />

      <Modal
        isOpen={loadingOverlay.open}
        onClose={() => {}}
        variant="modal"
        size="sm"
        title={loadingOverlay.title}
        showFooter={false}
      >
        <div className="flex flex-col items-center justify-center py-6 text-center space-y-3">
          <div className="w-10 h-10 border-4 border-[#01a59c] border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
            {loadingOverlay.message}
          </p>
        </div>
      </Modal>
    </div>
  )
}
