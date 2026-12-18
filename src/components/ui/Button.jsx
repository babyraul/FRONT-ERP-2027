import { ArrowPathIcon } from '@heroicons/react/24/outline'

/**
 * Botón base global del sistema.
 *
 * Variantes: primary | secondary | outline | ghost | danger | warning | dark | soft | excel | pdf
 * Tamaños:   xs | sm | md | icon
 */
const VARIANTS = {
  primary: 'bg-[#01a59c] hover:bg-[#018f86] text-white shadow-sm border border-transparent',
  dark: 'bg-[#01473d] hover:bg-[#025a4d] text-white shadow-sm border border-transparent',
  secondary: 'bg-[#35605a] dark:bg-[#35605a] border border-[#35605a] dark:border-slate-700 text-white dark:text-slate-200 hover:bg-[#2e544e] dark:hover:bg-[#2e544e] shadow-sm',
  outline: 'bg-transparent border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800',
  ghost: 'bg-transparent border border-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800',
  soft: 'bg-teal-50 dark:bg-teal-900/20 text-[#01a59c] hover:bg-teal-100 dark:hover:bg-teal-900/40 border border-transparent',
  danger: 'bg-red-500 hover:bg-red-600 dark:bg-red-900/20 dark:hover:bg-red-900/40 text-white border border-transparent',
  warning: 'bg-orange-400 hover:bg-orange-500 text-white border border-transparent',
  excel: 'bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-700 border border-transparent text-white shadow-sm',
  pdf: 'bg-[#d32f2f] hover:bg-[#b71c1c] dark:bg-[#c62828] dark:hover:bg-[#b71c1c] border border-transparent text-white shadow-sm'
}

const SIZES = {
  xs: 'p-1.5 text-[11px] gap-1 rounded-lg',
  sm: 'px-3 py-1.5 text-xs gap-1.5 rounded-xl',
  md: 'h-9 px-3.5 text-xs gap-1.5 rounded-xl',
  icon: 'h-9 w-9 p-0 rounded-xl'
}

export default function Button({
  variant = 'secondary',
  size = 'md',
  icon: Icon,
  iconClassName = '',
  loading = false,
  disabled = false,
  hideLabelOnMobile = false,
  className = '',
  type = 'button',
  children,
  ...props
}) {
  const isDisabled = disabled || loading
  const iconSize = size === 'xs' ? 'h-4 w-4' : 'h-4 w-4'

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={`inline-flex items-center justify-center font-bold transition-all active:scale-95 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed disabled:active:scale-100 ${VARIANTS[variant] || VARIANTS.secondary} ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {loading && !Icon ? (
        <ArrowPathIcon className={`${iconSize} animate-spin`} />
      ) : Icon ? (
        <Icon className={`${iconSize} shrink-0 ${iconClassName}`} />
      ) : null}
      {children && (
        <span className={hideLabelOnMobile ? 'hidden sm:inline' : ''}>{children}</span>
      )}
    </button>
  )
}
