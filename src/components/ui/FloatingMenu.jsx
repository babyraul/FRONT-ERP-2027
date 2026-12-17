import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

/**
 * Primitiva reutilizable de menú flotante renderizado en Portal sobre document.body.
 * Calcula automáticamente la posición respecto al anchorRef con flip vertical si falta espacio.
 */
export default function FloatingMenu({
  isOpen,
  onClose,
  anchorRef,
  coords: externalCoords = null,
  width = 'w-56',
  align = 'left',
  className = '',
  children,
}) {
  const menuRef = useRef(null)
  const [pos, setPos] = useState(externalCoords)

  useLayoutEffect(() => {
    if (!isOpen) {
      setPos(null)
      return
    }
    if (externalCoords) {
      setPos(externalCoords)
      return
    }
    const anchorEl = anchorRef?.current
    if (!anchorEl) return

    const updatePosition = () => {
      const rect = anchorEl.getBoundingClientRect()
      const menuRect = menuRef.current?.getBoundingClientRect()
      const menuWidth = menuRect?.width || 224
      const menuHeight = menuRect?.height || 180

      const openUp = rect.bottom + menuHeight + 8 > window.innerHeight
      const top = openUp ? Math.max(10, rect.top - menuHeight - 6) : rect.bottom + 6

      const rawLeft = align === 'right' ? rect.right - menuWidth : rect.left
      const left = Math.min(Math.max(10, rawLeft), window.innerWidth - menuWidth - 10)
      setPos({ top, left })
    }

    updatePosition()
    const raf = requestAnimationFrame(updatePosition)
    return () => cancelAnimationFrame(raf)
  }, [isOpen, anchorRef, externalCoords, align])

  useEffect(() => {
    if (!isOpen) return

    const close = () => onClose?.()
    const handleClickOutside = (e) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(e.target) &&
        (!anchorRef?.current || !anchorRef.current.contains(e.target))
      ) {
        close()
      }
    }
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') close()
    }

    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, onClose, anchorRef])

  if (!isOpen) return null

  return createPortal(
    <div
      ref={menuRef}
      style={{
        position: 'fixed',
        top: `${pos?.top ?? -9999}px`,
        left: `${pos?.left ?? -9999}px`,
        zIndex: 99999,
      }}
      className={`${width} p-1.5 bg-white/95 dark:bg-[var(--panel)] border border-slate-200/90 dark:border-slate-700/80 rounded-xl shadow-xl flex flex-col gap-0.5 text-left backdrop-blur-md ring-1 ring-slate-900/5 dark:ring-white/10 ${className}`}
    >
      {children}
    </div>,
    document.body
  )
}
