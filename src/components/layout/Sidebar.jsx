import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  XMarkIcon,
  Bars3Icon,
  ChevronDownIcon,
  StarIcon,
  Cog6ToothIcon
} from '@heroicons/react/24/outline'
import { StarIcon as StarSolidIcon } from '@heroicons/react/24/solid'
import { useAuthStore } from '../../store/useAuthStore'
import {
  buildNavData,
  FAVORITES_KEY,
  ACTIVE_SECTION_KEY,
  FAVORITES_EVENT,
  MAX_FAVORITES,
  readJsonStorage,
  writeJsonStorage
} from './menuUtils.js'

const FLYOUT_CLOSE_DELAY = 160

const isPathMatch = (pathname, target) =>
  Boolean(target) && (pathname === target || pathname.startsWith(`${target}/`))

export default function Sidebar({ collapsed, onToggleCollapse, mobileOpen, onClose }) {
  const { user, menu } = useAuthStore()
  const { pathname } = useLocation()
  const navigate = useNavigate()

  const isCollapsed = collapsed && !mobileOpen

  const [activeSectionId, setActiveSectionId] = useState(() =>
    readJsonStorage(ACTIVE_SECTION_KEY, null)
  )
  const [favsOpen, setFavsOpen] = useState(true)
  const [favorites, setFavorites] = useState(() => readJsonStorage(FAVORITES_KEY, []))
  const [flyout, setFlyout] = useState(null)

  const flyoutRef = useRef(null)
  const closeTimerRef = useRef(null)

  const { sections, flatItems } = useMemo(() => buildNavData(menu, user), [menu, user])

  const configuracionModule = useMemo(
    () => menu?.find((m) => m.codigo === 'CONFIGURACION') || null,
    [menu]
  )

  const configNav = useMemo(() => {
    if (!configuracionModule) return null
    const { sections: cfgSections } = buildNavData([configuracionModule], null, {
      includeConfig: true
    })
    return cfgSections[0] || null
  }, [configuracionModule])

  const allNavItems = useMemo(() => {
    const cfgItems = configNav?.items || []
    return [...flatItems, ...cfgItems]
  }, [flatItems, configNav])

  // Acordeón estricto: abrir únicamente la sección que contiene la ruta activa
  useEffect(() => {
    if (sections.length === 0) return
    const activeSection = sections.find(
      (sec) =>
        isPathMatch(pathname, sec.ruta) ||
        sec.items.some((it) => isPathMatch(pathname, it.to))
    )
    if (activeSection && activeSection.items.length > 0) {
      setActiveSectionId((prev) => {
        if (prev === activeSection.id) return prev
        writeJsonStorage(ACTIVE_SECTION_KEY, activeSection.id)
        return activeSection.id
      })
    }
  }, [pathname, sections])

  // Sincronizar favoritos si cambian desde otra pestaña o componente
  useEffect(() => {
    const syncFavorites = () => setFavorites(readJsonStorage(FAVORITES_KEY, []))
    window.addEventListener(FAVORITES_EVENT, syncFavorites)
    window.addEventListener('storage', syncFavorites)
    return () => {
      window.removeEventListener(FAVORITES_EVENT, syncFavorites)
      window.removeEventListener('storage', syncFavorites)
    }
  }, [])

  const clearFlyoutTimer = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
  }, [])

  const closeFlyoutNow = useCallback(() => {
    clearFlyoutTimer()
    setFlyout(null)
  }, [clearFlyoutTimer])

  const scheduleFlyoutClose = useCallback(() => {
    clearFlyoutTimer()
    closeTimerRef.current = setTimeout(() => {
      setFlyout(null)
    }, FLYOUT_CLOSE_DELAY)
  }, [clearFlyoutTimer])

  useEffect(() => {
    if (!isCollapsed) closeFlyoutNow()
  }, [isCollapsed, closeFlyoutNow])

  useEffect(() => {
    closeFlyoutNow()
  }, [pathname, closeFlyoutNow])

  useEffect(() => {
    return () => clearFlyoutTimer()
  }, [clearFlyoutTimer])

  // Cerrar flyout con Escape o clic fuera
  useEffect(() => {
    if (!flyout) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') closeFlyoutNow()
    }
    const onMouseDown = (e) => {
      if (flyoutRef.current?.contains(e.target)) return
      const sidebarEl = document.getElementById('app-sidebar')
      if (sidebarEl?.contains(e.target)) return
      closeFlyoutNow()
    }
    window.addEventListener('keydown', onKeyDown)
    document.addEventListener('mousedown', onMouseDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('mousedown', onMouseDown)
    }
  }, [flyout, closeFlyoutNow])

  const toggleSection = (sectionId) => {
    setActiveSectionId((prev) => {
      const next = prev === sectionId ? null : sectionId
      writeJsonStorage(ACTIVE_SECTION_KEY, next)
      return next
    })
  }

  const toggleFavorite = (e, to) => {
    e.preventDefault()
    e.stopPropagation()
    setFavorites((prev) => {
      const exists = prev.includes(to)
      const next = exists ? prev.filter((f) => f !== to) : [...prev, to].slice(0, MAX_FAVORITES)
      writeJsonStorage(FAVORITES_KEY, next)
      window.dispatchEvent(new Event(FAVORITES_EVENT))
      return next
    })
  }

  const favoriteItems = useMemo(() => {
    const byPath = new Map(allNavItems.map((it) => [it.to, it]))
    return favorites.map((path) => byPath.get(path)).filter(Boolean)
  }, [favorites, allNavItems])

  const isConfigActive = useMemo(() => {
    if (isPathMatch(pathname, '/configuracion') || isPathMatch(pathname, '/permisos')) {
      return true
    }
    return Boolean(configNav?.items?.some((it) => isPathMatch(pathname, it.to)))
  }, [pathname, configNav])

  const openFlyout = (e, data) => {
    if (!isCollapsed || !data?.items?.length) return
    clearFlyoutTimer()
    const rect = e.currentTarget.getBoundingClientRect()
    const maxTop = Math.max(8, window.innerHeight - 280)
    const top = Math.min(Math.max(8, rect.top - 4), maxTop)
    setFlyout({
      id: data.id,
      title: data.title,
      items: data.items,
      headerTo: data.headerTo || null,
      left: rect.right + 10,
      top
    })
  }

  const handleLinkClick = () => {
    closeFlyoutNow()
    if (mobileOpen) onClose()
  }

  const renderFavButton = (to, isFav, alwaysVisible = false) => (
    <button
      type="button"
      onClick={(e) => toggleFavorite(e, to)}
      className={`absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer transition-opacity ${
        alwaysVisible || isFav
          ? 'opacity-100 text-amber-300 hover:text-amber-200'
          : 'opacity-0 group-hover/item:opacity-100 text-white/45 hover:text-amber-300'
      }`}
      title={isFav ? 'Quitar de accesos rápidos' : 'Fijar en accesos rápidos'}
      aria-label={isFav ? 'Quitar de accesos rápidos' : 'Fijar en accesos rápidos'}
    >
      {isFav ? <StarSolidIcon className="h-3.5 w-3.5" /> : <StarIcon className="h-3.5 w-3.5" />}
    </button>
  )

  return (
    <>
      <div
        className={`sidebar-overlay ${mobileOpen ? 'is-visible' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        id="app-sidebar"
        className={`sidebar ${collapsed ? 'is-collapsed' : ''} ${mobileOpen ? 'is-open' : ''}`}
      >
        {/* Header limpio */}
        <div className="sidebar-header">
          {isCollapsed ? (
            <div className="w-full flex items-center justify-center">
              <button
                id="sidebar-expand-btn"
                type="button"
                onClick={onToggleCollapse}
                className="hidden lg:flex items-center justify-center h-9 w-9 rounded-lg bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
                title="Expandir menú"
                aria-label="Expandir menú"
              >
                <Bars3Icon className="h-5 w-5" />
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center min-w-0">
                <img
                  src="/images/LogoMIFACTURA_blanco2.png"
                  alt="Mi Factura Perú"
                  className="h-10 w-auto object-contain"
                />
              </div>

              <div className="flex items-center gap-1">
                <button
                  id="sidebar-collapse-btn"
                  type="button"
                  onClick={onToggleCollapse}
                  className="hidden lg:flex icon-btn text-white/75 hover:text-white hover:bg-white/10 cursor-pointer"
                  title="Colapsar menú"
                  aria-label="Colapsar menú"
                >
                  <Bars3Icon className="h-5 w-5" />
                </button>

                <button
                  id="sidebar-close"
                  type="button"
                  onClick={onClose}
                  className="icon-btn lg:hidden text-white/75 hover:text-white hover:bg-white/10 cursor-pointer"
                  aria-label="Cerrar menú"
                >
                  <XMarkIcon className="h-5 w-5" />
                </button>
              </div>
            </>
          )}
        </div>

        {/* Navegación principal */}
        <nav className="flex-1 px-2.5 py-3 overflow-y-auto space-y-1">
          {!menu ? (
            <div className="text-white/50 text-xs px-3 py-2">
              {isCollapsed ? '...' : 'Cargando menú...'}
            </div>
          ) : isCollapsed ? (
            /* Modo Colapsado: solo iconos de primer nivel + Flyout */
            <div className="flex flex-col items-center space-y-1.5">
              {favoriteItems.length > 0 && (
                <div className="w-full flex flex-col items-center pb-2 mb-1 border-b border-white/10">
                  <button
                    type="button"
                    onMouseEnter={(e) =>
                      openFlyout(e, {
                        id: 'favorites',
                        title: 'Accesos rápidos',
                        items: favoriteItems
                      })
                    }
                    onMouseLeave={scheduleFlyoutClose}
                    onClick={(e) =>
                      openFlyout(e, {
                        id: 'favorites',
                        title: 'Accesos rápidos',
                        items: favoriteItems
                      })
                    }
                    className={`h-10 w-10 mx-auto rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                      flyout?.id === 'favorites'
                        ? 'bg-white/15 text-amber-300'
                        : 'text-amber-300/90 hover:bg-white/10 hover:text-amber-200'
                    }`}
                    title="Accesos rápidos"
                    aria-label="Accesos rápidos"
                  >
                    <StarSolidIcon className="h-5 w-5" />
                  </button>
                </div>
              )}

              {sections.map((section) => {
                const Icon = section.icon
                const sectionHasActive =
                  isPathMatch(pathname, section.ruta) ||
                  section.items.some((it) => isPathMatch(pathname, it.to))

                if (section.items.length === 0 && section.ruta) {
                  return (
                    <NavLink
                      key={section.id}
                      to={section.ruta}
                      onMouseEnter={closeFlyoutNow}
                      onClick={handleLinkClick}
                      title={section.title}
                      aria-label={section.title}
                      className={({ isActive }) =>
                        `h-10 w-10 mx-auto rounded-xl flex items-center justify-center transition-colors ${
                          isActive
                            ? 'bg-[#01a59c] text-white shadow-md'
                            : 'text-white/75 hover:bg-white/10 hover:text-white'
                        }`
                      }
                    >
                      <Icon className="h-5 w-5 shrink-0" />
                    </NavLink>
                  )
                }

                const isFlyoutOpen = flyout?.id === section.id
                return (
                  <button
                    key={section.id}
                    type="button"
                    onMouseEnter={(e) =>
                      openFlyout(e, {
                        id: section.id,
                        title: section.title,
                        items: section.items
                      })
                    }
                    onMouseLeave={scheduleFlyoutClose}
                    onClick={(e) =>
                      openFlyout(e, {
                        id: section.id,
                        title: section.title,
                        items: section.items
                      })
                    }
                    className={`relative h-10 w-10 mx-auto rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                      sectionHasActive
                        ? 'bg-[#01a59c] text-white shadow-md'
                        : isFlyoutOpen
                          ? 'bg-white/15 text-white'
                          : 'text-white/75 hover:bg-white/10 hover:text-white'
                    }`}
                    title={section.title}
                    aria-label={section.title}
                    aria-expanded={isFlyoutOpen}
                  >
                    <Icon className="h-5 w-5 shrink-0" />
                  </button>
                )
              })}
            </div>
          ) : (
            /* Modo Expandido: minimalista, plano, acordeón estricto */
            <>
              {favoriteItems.length > 0 && (
                <div className="pb-2 mb-2 border-b border-white/10">
                  <button
                    type="button"
                    onClick={() => setFavsOpen((o) => !o)}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold uppercase tracking-wider text-amber-300/95 hover:bg-white/5 transition-colors cursor-pointer"
                    aria-expanded={favsOpen}
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <StarSolidIcon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">Accesos rápidos</span>
                      <span className="text-[10px] text-white/50 font-normal">
                        ({favoriteItems.length})
                      </span>
                    </span>
                    <ChevronDownIcon
                      className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
                        favsOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {favsOpen && (
                    <ul className="mt-1 space-y-0.5">
                      {favoriteItems.map(({ to, icon: Icon, label }) => (
                        <li key={`fav-${to}`} className="group/item relative">
                          <NavLink
                            to={to}
                            onClick={handleLinkClick}
                            className={({ isActive }) =>
                              `nav-link pr-7 ${isActive ? 'is-active' : ''}`
                            }
                          >
                            <Icon className="h-4 w-4 shrink-0" />
                            <span className="sidebar-label truncate">{label}</span>
                          </NavLink>
                          {renderFavButton(to, true, true)}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {sections.map((section) => {
                const Icon = section.icon
                const sectionHasActive =
                  isPathMatch(pathname, section.ruta) ||
                  section.items.some((it) => isPathMatch(pathname, it.to))

                if (section.items.length === 0 && section.ruta) {
                  const isFav = favorites.includes(section.ruta)
                  return (
                    <div key={section.id} className="group/item relative">
                      <NavLink
                        to={section.ruta}
                        onClick={handleLinkClick}
                        className={({ isActive }) =>
                          `nav-link pr-7 ${isActive ? 'is-active' : ''}`
                        }
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="sidebar-label truncate">{section.title}</span>
                      </NavLink>
                      {renderFavButton(section.ruta, isFav)}
                    </div>
                  )
                }

                const isOpen = activeSectionId === section.id

                return (
                  <div key={section.id}>
                    <button
                      type="button"
                      onClick={() => toggleSection(section.id)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer ${
                        isOpen
                          ? 'text-white bg-white/10'
                          : sectionHasActive
                            ? 'text-white hover:bg-white/10'
                            : 'text-white/80 hover:bg-white/10 hover:text-white'
                      }`}
                      aria-expanded={isOpen}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className="h-4 w-4 shrink-0 text-white/80" />
                        <span className="truncate">{section.title}</span>
                        {!isOpen && sectionHasActive && (
                          <span
                            className="h-1.5 w-1.5 rounded-full bg-[#01a59c] shrink-0"
                            aria-hidden="true"
                          />
                        )}
                      </span>
                      <ChevronDownIcon
                        className={`h-3.5 w-3.5 shrink-0 text-white/60 transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    <div
                      className={`grid transition-[grid-template-rows] duration-200 ease-in-out ${
                        isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                      }`}
                    >
                      <div className="overflow-hidden min-h-0">
                        <ul className="ml-4 pl-2.5 border-l border-white/15 space-y-0.5 mt-1 mb-1.5">
                          {section.items.map(({ to, icon: ItemIcon, label }) => {
                            const isFav = favorites.includes(to)
                            return (
                              <li key={to} className="group/item relative">
                                <NavLink
                                  to={to}
                                  id={`nav-${to.replace(/[^a-zA-Z0-9]/g, '-')}`}
                                  onClick={handleLinkClick}
                                  className={({ isActive }) =>
                                    `nav-link pr-7 ${isActive ? 'is-active' : ''}`
                                  }
                                >
                                  <ItemIcon className="h-4 w-4 shrink-0" />
                                  <span className="sidebar-label truncate">{label}</span>
                                </NavLink>
                                {renderFavButton(to, isFav)}
                              </li>
                            )
                          })}
                        </ul>
                      </div>
                    </div>
                  </div>
                )
              })}
            </>
          )}
        </nav>

        {/* Acceso fijo inferior a Configuración */}
        {configuracionModule && (
          <div className="px-2.5 py-2 border-t border-white/10 shrink-0">
            {isCollapsed ? (
              <button
                type="button"
                onClick={() => {
                  closeFlyoutNow()
                  navigate('/configuracion')
                }}
                onMouseEnter={(e) =>
                  openFlyout(e, {
                    id: 'configuracion',
                    title: configNav?.title || 'Configuración',
                    headerTo: '/configuracion',
                    items: configNav?.items || []
                  })
                }
                onMouseLeave={scheduleFlyoutClose}
                className={`h-10 w-10 mx-auto rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                  isConfigActive
                    ? 'bg-[#01a59c] text-white shadow-md'
                    : flyout?.id === 'configuracion'
                      ? 'bg-white/15 text-white'
                      : 'text-white/75 hover:bg-white/10 hover:text-white'
                }`}
                title="Configuración"
                aria-label="Configuración"
              >
                <Cog6ToothIcon className="h-5 w-5 shrink-0" />
              </button>
            ) : (
              <NavLink
                to="/configuracion"
                onClick={handleLinkClick}
                className={({ isActive }) =>
                  `nav-link ${isActive || isConfigActive ? 'is-active' : ''}`
                }
              >
                <Cog6ToothIcon className="h-4 w-4 shrink-0" />
                <span className="sidebar-label truncate">Configuración</span>
              </NavLink>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="sidebar-footer">
          <span className="sidebar-label">
            v1.0.0 &copy; {new Date().getFullYear()} MiFacturaPeru
          </span>
        </div>
      </aside>

      {/* Flyout flotante para modo colapsado */}
      {isCollapsed &&
        flyout &&
        createPortal(
          <div
            ref={flyoutRef}
            onMouseEnter={clearFlyoutTimer}
            onMouseLeave={scheduleFlyoutClose}
            style={{ top: flyout.top, left: flyout.left }}
            className="sidebar-flyout fixed z-[9990] w-60 max-h-[calc(100vh-24px)] overflow-y-auto rounded-xl p-2 text-white"
            role="menu"
            aria-label={flyout.title}
          >
            <div className="px-2.5 py-1.5 mb-1 border-b border-white/10 flex items-center justify-between gap-2">
              {flyout.headerTo ? (
                <NavLink
                  to={flyout.headerTo}
                  onClick={handleLinkClick}
                  className="text-xs font-bold uppercase tracking-wider text-white/95 hover:text-white truncate"
                >
                  {flyout.title}
                </NavLink>
              ) : (
                <span className="text-xs font-bold uppercase tracking-wider text-white/95 truncate">
                  {flyout.title}
                </span>
              )}
            </div>

            <ul className="space-y-0.5">
              {flyout.items.map(({ to, icon: ItemIcon, label }) => {
                const isFav = favorites.includes(to)
                return (
                  <li key={`flyout-${to}`} className="group/item relative">
                    <NavLink
                      to={to}
                      onClick={handleLinkClick}
                      className={({ isActive }) =>
                        `nav-link pr-7 ${isActive ? 'is-active' : ''}`
                      }
                    >
                      <ItemIcon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{label}</span>
                    </NavLink>
                    {renderFavButton(to, isFav)}
                  </li>
                )
              })}
            </ul>
          </div>,
          document.body
        )}
    </>
  )
}
