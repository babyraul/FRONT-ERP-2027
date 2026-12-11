import React, { useEffect } from 'react';
import { AlertTriangle, AlertCircle, Info, CheckCircle2, HelpCircle, Loader2, X } from 'lucide-react';

/**
 * Componente ModalConfirmacion Reusable Global
 * Modal centrado de alta jerarquía (z-[9999]), con overlay completo sobre el Navbar,
 * diseño corporativo coherente con el sistema, animaciones fluidas y botones temáticos.
 *
 * @param {boolean} isOpen - Estado de visibilidad del modal
 * @param {function} onClose - Función al cancelar o cerrar el modal
 * @param {function} onConfirm - Función ejecutada al confirmar la acción
 * @param {string} [title="¿Confirmar acción?"] - Título principal
 * @param {React.ReactNode} [message] - Mensaje descriptivo o advertencia
 * @param {string} [confirmText="Confirmar"] - Texto del botón de confirmación
 * @param {string} [cancelText="Cancelar"] - Texto del botón de cancelación
 * @param {'danger'|'warning'|'primary'|'success'|'info'} [variant="warning"] - Variante de severidad
 * @param {boolean} [isLoading=false] - Muestra spinner y desactiva interacción
 * @param {string} [maxWidth="max-w-md"] - Ancho máximo del modal
 * @param {React.ReactNode} [icon] - Ícono personalizado opcional
 */
export const ModalConfirmacion = ({
  isOpen = false,
  onClose,
  onConfirm,
  title = "¿Confirmar acción?",
  message,
  confirmText = "Confirmar",
  cancelText = "Cancelar",
  variant = "warning",
  isLoading = false,
  maxWidth = "max-w-md",
  icon
}) => {
  // Bloquear scroll de la página mientras el modal esté abierto
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  // Cerrar con Escape sólo si no está en proceso
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen && !isLoading && onClose) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLoading, onClose]);

  if (!isOpen) return null;

  const variantConfigs = {
    danger: {
      badgeClass: 'bg-red-500/10 text-red-500 border border-red-500/20 shadow-red-500/10',
      btnClass: 'bg-red-600 hover:bg-red-700 text-white shadow-lg shadow-red-600/30 active:scale-95 border border-red-500/30',
      defaultIcon: <AlertTriangle size={24} className="text-red-500 animate-pulse" />,
    },
    warning: {
      badgeClass: 'bg-amber-500/10 text-amber-500 border border-amber-500/20 shadow-amber-500/10',
      btnClass: 'bg-amber-600 hover:bg-amber-700 text-white shadow-lg shadow-amber-600/30 active:scale-95 border border-amber-500/30',
      defaultIcon: <AlertCircle size={24} className="text-amber-500" />,
    },
    primary: {
      badgeClass: 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 shadow-emerald-500/10',
      btnClass: 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/30 active:scale-95 border border-emerald-500/30',
      defaultIcon: <HelpCircle size={24} className="text-emerald-500" />,
    },
    success: {
      badgeClass: 'bg-teal-500/10 text-teal-500 border border-teal-500/20 shadow-teal-500/10',
      btnClass: 'bg-teal-600 hover:bg-teal-700 text-white shadow-lg shadow-teal-600/30 active:scale-95 border border-teal-500/30',
      defaultIcon: <CheckCircle2 size={24} className="text-teal-500" />,
    },
    info: {
      badgeClass: 'bg-blue-500/10 text-blue-500 border border-blue-500/20 shadow-blue-500/10',
      btnClass: 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/30 active:scale-95 border border-blue-500/30',
      defaultIcon: <Info size={24} className="text-blue-500" />,
    }
  };

  const currentConfig = variantConfigs[variant] || variantConfigs.warning;
  const activeIcon = icon || currentConfig.defaultIcon;

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget && !isLoading && onClose) {
      onClose();
    }
  };

  const handleConfirm = async (e) => {
    e?.preventDefault?.();
    if (isLoading) return;
    if (onConfirm) {
      await onConfirm();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200"
      onClick={handleBackdropClick}
    >
      <div
        className={`bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-3xl w-full ${maxWidth} shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-200`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera / Botón de cierre discreto */}
        <div className="pt-4 pr-4 flex justify-end">
          <button
            type="button"
            disabled={isLoading}
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title="Cerrar"
          >
            <X size={18} />
          </button>
        </div>

        {/* Cuerpo del Diálogo */}
        <div className="px-6 pb-6 pt-1 text-center">
          <div className={`mx-auto w-14 h-14 rounded-2xl flex items-center justify-center mb-4 shadow-sm ${currentConfig.badgeClass}`}>
            {activeIcon}
          </div>

          <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight mb-2">
            {title}
          </h3>

          {message && (
            <div className="text-xs sm:text-sm text-slate-600 dark:text-zinc-300 leading-relaxed font-normal mb-6">
              {message}
            </div>
          )}

          {/* Acciones */}
          <div className="flex flex-col-reverse sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              disabled={isLoading}
              onClick={onClose}
              className="w-full sm:w-1/2 px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-zinc-900 hover:bg-slate-200 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-800 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed active:scale-95"
            >
              {cancelText}
            </button>
            <button
              type="button"
              disabled={isLoading}
              onClick={handleConfirm}
              className={`w-full sm:w-1/2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${currentConfig.btnClass}`}
            >
              {isLoading && <Loader2 size={14} className="animate-spin" />}
              {confirmText}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ModalConfirmacion;
