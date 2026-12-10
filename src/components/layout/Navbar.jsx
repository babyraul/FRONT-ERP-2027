import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import {
  Bars3Icon,
  ArrowRightOnRectangleIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  Cog6ToothIcon,
  MagnifyingGlassIcon,
  MapPinIcon,
  ClockIcon,
  XMarkIcon
} from '@heroicons/react/24/outline'
import { StarIcon as StarSolidIcon } from '@heroicons/react/24/solid'
import { useAuthStore } from '../../store/useAuthStore.js'
import { toast } from '../../utils/toast'
import ThemeToggle from '../ThemeToggle.jsx'
import {
  buildNavData,
  resolveBreadcrumb,
  FAVORITES_KEY,
  RECENTS_KEY,
  FAVORITES_EVENT,
  MAX_RECENTS,
  readStringArrayStorage,
  writeJsonStorage
} from './menuUtils.js'
import { NotificacionesBell } from '../../modules/notificaciones'

export default function Navbar({ onMenuClick }) {
  const { user, logout, menu, switchBranch } = useAuthStore()
  const navigate = useNavigate()
  const { pathname } = useLocation()

  const [menuOpen, setMenuOpen] = useState(false)
  const [isSwitching, setIsSwitching] = useState(false)
  const menuRef = useRef(null)

  // Paleta de comandos (Ctrl+K)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [paletteQuery, setPaletteQuery] = useState('')
  const [activeIdx, setActiveIdx] = useState(0)
  const [favorites, setFavorites] = useState(() => readStringArrayStorage(FAVORITES_KEY))
  const [recents, setRecents] = useState(() => readStringArrayStorage(RECENTS_KEY))
  const paletteInputRef = useRef(null)

  const { flatItems } = useMemo(() => buildNavData(menu, user, { includeConfig: true }), [menu, user])
  const breadcrumb = useMemo(() => resolveBreadcrumb(pathname, flatItems), [pathname, flatItems])

  // Sincronizar favoritos con Sidebar / otras pestañas
  useEffect(() => {
    const syncFavorites = () => {
      const incoming = readStringArrayStorage(FAVORITES_KEY)
      setFavorites((prev) => (JSON.stringify(prev) === JSON.stringify(incoming) ? prev : incoming))
    }
    window.addEventListener(FAVORITES_EVENT, syncFavorites)
    window.addEventListener('storage', syncFavorites)
    return () => {
      window.removeEventListener(FAVORITES_EVENT, syncFavorites)
      window.removeEventListener('storage', syncFavorites)
    }
  }, [])

  // Registrar rutas recientes cuando corresponden a módulos válidos
  useEffect(() => {
    if (flatItems.length === 0) return
    const matched = flatItems.find((it) => it.to === pathname)
    if (!matched) return
    setRecents((prev) => {
      if (prev[0] === matched.to) return prev
      const next = [matched.to, ...prev.filter((p) => p !== matched.to)].slice(0, MAX_RECENTS)
      writeJsonStorage(RECENTS_KEY, next)
      return next
    })
  }, [pathname, flatItems])

  const { paletteGroups, paletteResults } = useMemo(() => {
    const q = paletteQuery.trim().toLowerCase()
    if (q) {
      const matches = flatItems
        .filter(
          (it) =>
            it.label?.toLowerCase().includes(q) ||
            it.sectionTitle?.toLowerCase().includes(q) ||
            it.codigo?.toLowerCase().includes(q) ||
            it.to?.toLowerCase().includes(q)
        )
        .slice(0, 12)
      return {
        paletteGroups: matches.length > 0 ? [{ key: 'search', title: 'Resultados', items: matches }] : [],
        paletteResults: matches
      }
    }

    const byPath = new Map(flatItems.map((it) => [it.to, it]))
    const favItems = favorites.map((p) => byPath.get(p)).filter(Boolean)
    const favSet = new Set(favItems.map((it) => it.to))

    const recentItems = recents
      .map((p) => byPath.get(p))
      .filter((it) => Boolean(it) && !favSet.has(it.to))
    const recentSet = new Set(recentItems.map((it) => it.to))

    const otherItems = flatItems
      .filter((it) => !favSet.has(it.to) && !recentSet.has(it.to))
      .slice(0, 10)

    const groups = []
    if (favItems.length > 0) groups.push({ key: 'favs', title: 'Favoritos', items: favItems })
    if (recentItems.length > 0) groups.push({ key: 'recents', title: 'Recientes', items: recentItems })
    if (otherItems.length > 0) groups.push({ key: 'all', title: 'Accesos', items: otherItems })

    return {
      paletteGroups: groups,
      paletteResults: groups.flatMap((g) => g.items)
    }
  }, [flatItems, paletteQuery, favorites, recents])

  // Cerrar dropdown de usuario al hacer clic o tocar fuera
  useEffect(() => {
    const onPointerDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [])

  // Atajo global Ctrl+K / Cmd+K
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((prev) => !prev)
        setPaletteQuery('')
        setActiveIdx(0)
      } else if (e.key === 'Escape' && paletteOpen) {
        setPaletteOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [paletteOpen])

  useEffect(() => {
    if (paletteOpen) {
      setTimeout(() => paletteInputRef.current?.focus(), 10)
    }
  }, [paletteOpen])

  const openPalette = () => {
    setPaletteQuery('')
    setActiveIdx(0)
    setPaletteOpen(true)
  }

  const handlePaletteKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIdx((i) => Math.min(i + 1, Math.max(0, paletteResults.length - 1)))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIdx((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter' && paletteResults[activeIdx]) {
      e.preventDefault()
      navigate(paletteResults[activeIdx].to)
      setPaletteOpen(false)
    }
  }

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  const nombre = user?.nombre ?? user?.usuario ?? 'Usuario'
  const initials =
    nombre
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || 'U'
  const rol = user?.es_super_admin ? 'Super Admin' : (user?.active_acceso?.rol_nombre || '')
  const sucursalActiva = user?.es_super_admin ? 'Todas las Sucursales' : (user?.active_acceso?.sucursal_nombre || '')
  const configuracionModule = menu?.find((m) => m.codigo === 'CONFIGURACION')

  const handleSwitchBranch = async (e) => {
    const branchId = e.target.value
    if (!branchId || branchId === user?.active_acceso?.branch_id) return

    setIsSwitching(true)
    const res = await switchBranch(branchId)
    setIsSwitching(false)

    if (res.success) {
      toast.success('Cambio de sucursal exitoso')
      navigate('/dashboard')
    } else {
      toast.error('Error', res.message || 'No se pudo cambiar de sucursal')
    }
  }

  const favSet = useMemo(() => new Set(favorites), [favorites])
  const recentSet = useMemo(() => new Set(recents), [recents])

  let flatCursor = 0

  return (
    <header className="navbar flex items-center justify-between gap-2 sm:gap-3" style={{ backgroundColor: '#01a59c' }}>
      {/* Izquierda: Menú móvil + Breadcrumb contextual */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1">
        <button
          id="navbar-menu"
          onClick={onMenuClick}
          className="icon-btn lg:hidden text-white hover:bg-white/15 hover:text-white cursor-pointer shrink-0"
          aria-label="Menú"
        >
          <Bars3Icon className="h-5 w-5" />
        </button>

        {breadcrumb && (
          <>
            <span className="text-xs font-bold text-white truncate sm:hidden">
              {breadcrumb.label}
            </span>
            <div className="hidden sm:flex items-center gap-1.5 text-white/90 text-xs font-medium min-w-0">
              <span className="text-white/75 truncate max-w-[110px] lg:max-w-[160px]">
                {breadcrumb.sectionTitle}
              </span>
              <ChevronRightIcon className="h-3.5 w-3.5 text-white/60 shrink-0" />
              <span className="font-bold text-white truncate">{breadcrumb.label}</span>
            </div>
          </>
        )}
      </div>

      {/* Centro: Búsqueda global unificada (desktop) */}
      <div className="hidden md:flex items-center justify-center shrink-0">
        <button
          type="button"
          onClick={openPalette}
          className="w-40 lg:w-56 xl:w-72 flex items-center justify-between gap-2 px-2.5 lg:px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-medium transition-colors cursor-pointer"
          title="Buscar módulo o pantalla (Ctrl + K)"
        >
          <span className="flex items-center gap-2 min-w-0">
            <MagnifyingGlassIcon className="h-3.5 w-3.5 text-white/85 shrink-0" />
            <span className="text-white/90 truncate xl:hidden">Buscar...</span>
            <span className="hidden xl:inline text-white/90 truncate">Buscar módulo o pantalla...</span>
          </span>
          <kbd className="hidden lg:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-black/20 rounded text-white/90 shrink-0">
            Ctrl+K
          </kbd>
        </button>
      </div>

      {/* Derecha: Controles ordenados */}
      <div className="flex items-center justify-end gap-1 sm:gap-1.5 shrink-0">
        <button
          type="button"
          onClick={openPalette}
          className="icon-btn md:hidden text-white hover:bg-white/15 hover:text-white cursor-pointer"
          title="Buscar módulo (Ctrl + K)"
          aria-label="Buscar módulo"
        >
          <MagnifyingGlassIcon className="h-5 w-5" />
        </button>

        {!user?.es_super_admin && user?.accesos?.length > 1 && (
          <>
            <div className="hidden xl:flex items-center gap-1.5 bg-white/15 border border-white/20 rounded-lg px-2 py-1 hover:bg-white/20 transition-colors">
              <MapPinIcon className="h-3.5 w-3.5 text-white/85 shrink-0" />
              <select
                className="bg-transparent text-white text-xs font-medium cursor-pointer max-w-[170px] outline-none"
                value={user.active_acceso?.branch_id || ''}
                onChange={handleSwitchBranch}
                disabled={isSwitching}
                title="Cambiar de Sucursal"
              >
                {user.accesos.map((acc) => (
                  <option key={acc.branch_id} value={acc.branch_id} className="text-slate-800 bg-white">
                    {acc.sucursal_nombre} ({acc.empresa_nombre})
                  </option>
                ))}
              </select>
            </div>
            <span className="hidden xl:block h-5 w-px bg-white/20 mx-0.5" aria-hidden="true" />
          </>
        )}

        <NotificacionesBell className="text-white hover:bg-white/15 hover:text-white" />
        <ThemeToggle className="text-white hover:bg-white/15" />

        <span className="hidden sm:block h-5 w-px bg-white/20 mx-0.5" aria-hidden="true" />

        <div className="relative" ref={menuRef}>
          <button
            id="navbar-user-menu"
            onClick={() => setMenuOpen((o) => !o)}
            className="flex items-center gap-2 rounded-lg px-1.5 py-1 transition-colors hover:bg-white/15 text-white cursor-pointer"
          >
            <span className="h-8 w-8 rounded-lg bg-white/20 font-bold text-xs flex items-center justify-center shrink-0 text-white">
              {initials}
            </span>
            <div className="hidden sm:block text-left min-w-0">
              <p className="text-xs font-bold leading-tight text-white truncate max-w-[96px] lg:max-w-[120px] xl:max-w-[150px]">
                {nombre}
              </p>
              <p className="text-[11px] text-teal-100 leading-tight truncate max-w-[96px] lg:max-w-[120px] xl:max-w-[160px]">
                {sucursalActiva || rol}
              </p>
            </div>
            <ChevronDownIcon className="hidden sm:block h-4 w-4 text-white/80 shrink-0" />
          </button>

          {menuOpen && (
            <div className="dropdown w-60 max-w-[calc(100vw-1.5rem)]">
              <div className="px-4 py-3 sm:hidden border-b" style={{ borderColor: 'var(--border)' }}>
                <p className="text-sm font-bold">{nombre}</p>
                {rol && <p className="text-xs font-semibold text-blue-600">{rol}</p>}
                <p className="text-[10px] text-slate-500">{sucursalActiva}</p>
              </div>

              {!user?.es_super_admin && user?.accesos?.length > 1 && (
                <div className="px-4 py-2.5 xl:hidden border-b" style={{ borderColor: 'var(--border)' }}>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Sucursal activa
                  </label>
                  <select
                    className="input-field py-1.5 px-2 text-xs w-full"
                    value={user.active_acceso?.branch_id || ''}
                    onChange={handleSwitchBranch}
                    disabled={isSwitching}
                  >
                    {user.accesos.map((acc) => (
                      <option key={acc.branch_id} value={acc.branch_id}>
                        {acc.sucursal_nombre} ({acc.empresa_nombre})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {configuracionModule && (
                <div className="border-b border-slate-100 dark:border-slate-800 py-1">
                  <Link
                    to="/configuracion"
                    onClick={() => setMenuOpen(false)}
                    className="w-full px-4 py-2 flex items-center text-left hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  >
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                      <Cog6ToothIcon className="h-4 w-4" />
                      Administración
                    </span>
                  </Link>
                </div>
              )}

              <div className="py-1">
                <button id="navbar-logout" onClick={handleLogout} className="dropdown-item text-red-500 w-full text-left">
                  <ArrowRightOnRectangleIcon className="h-5 w-5" />
                  Cerrar sesión
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal Paleta de Comandos (Ctrl+K) */}
      {paletteOpen && createPortal(
        <div
          className="fixed inset-0 z-[99999] bg-slate-900/50 backdrop-blur-sm flex items-start justify-center pt-4 sm:pt-16 px-3 sm:px-4"
          onClick={() => setPaletteOpen(false)}
        >
          <div
            className="w-full max-w-lg max-h-[calc(100dvh-2rem)] sm:max-h-[calc(100dvh-8rem)] flex flex-col bg-white dark:bg-[var(--panel)] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 flex items-center gap-2.5 px-4 py-3 border-b border-slate-100 dark:border-slate-800">
              <MagnifyingGlassIcon className="h-5 w-5 text-slate-400 shrink-0" />
              <input
                ref={paletteInputRef}
                type="text"
                value={paletteQuery}
                onChange={(e) => {
                  setPaletteQuery(e.target.value)
                  setActiveIdx(0)
                }}
                onKeyDown={handlePaletteKeyDown}
                placeholder="Buscar módulo o pantalla (ej. Productos, Caja, Ventas)..."
                className="w-full bg-transparent text-sm text-slate-800 dark:text-white outline-none placeholder:text-slate-400"
              />
              <button
                type="button"
                onClick={() => setPaletteOpen(false)}
                className="sm:hidden p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer shrink-0"
                aria-label="Cerrar buscador"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
              <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-500 rounded shrink-0">
                ESC
              </kbd>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-2">
              {paletteResults.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">
                  No se encontraron accesos para "{paletteQuery}"
                </p>
              ) : (
                paletteGroups.map((group) => (
                  <div key={group.key}>
                    <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {group.title}
                    </div>
                    <div className="space-y-0.5">
                      {group.items.map((item) => {
                        const idx = flatCursor++
                        const Icon = item.icon
                        const isActive = idx === activeIdx
                        const isFav = favSet.has(item.to)
                        const isRecent = !isFav && recentSet.has(item.to)
                        return (
                          <button
                            key={`${group.key}-${item.to}`}
                            type="button"
                            onClick={() => {
                              navigate(item.to)
                              setPaletteOpen(false)
                            }}
                            onMouseEnter={() => setActiveIdx(idx)}
                            className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                              isActive
                                ? 'bg-teal-50 dark:bg-teal-950/50 text-[#01a59c]'
                                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                            }`}
                          >
                            <Icon className="h-4 w-4 shrink-0" />
                            <div className="flex-1 min-w-0">
                              <div className="text-xs font-bold truncate flex items-center gap-1.5">
                                <span className="truncate">{item.label}</span>
                                {isFav && <StarSolidIcon className="h-3 w-3 text-amber-400 shrink-0" />}
                                {isRecent && <ClockIcon className="h-3 w-3 text-slate-400 shrink-0" />}
                              </div>
                              <div className="text-[10px] text-slate-400 truncate">{item.sectionTitle}</div>
                            </div>
                            <span className="hidden sm:inline text-[10px] font-mono text-slate-400 shrink-0">
                              {item.to}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="shrink-0 px-4 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 flex items-center justify-between text-[10px] text-slate-400">
              <div className="hidden sm:flex items-center gap-3">
                <span>↑↓ Navegar</span>
                <span>↵ Abrir</span>
                <span>Esc Cerrar</span>
              </div>
              <span className="ml-auto">{paletteResults.length} accesos</span>
            </div>
          </div>
        </div>,
        document.body
      )}
    </header>
  )
}
