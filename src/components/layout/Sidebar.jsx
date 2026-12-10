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
import { toast } from '../../utils/toast'
import {
  buildNavData,
  FAVORITES_KEY,
  ACTIVE_SECTION_KEY,
  FAVORITES_EVENT,
  MAX_FAVORITES,
  readJsonStorage,
  readStringArrayStorage,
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
  const [favorites, setFavorites] = useState(() => readStringArrayStorage(FAVORITES_KEY))
  const [flyout, setFlyout] = useState(null)

  const flyoutRef = useRef(null)
  const closeTimerRef = useRef(null)
  const lastPointerTypeRef = useRef('mouse')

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

  // Cerrar flyout con Escape, clic/tap fuera o al redimensionar ventana
  useEffect(() => {
    if (!flyout) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') closeFlyoutNow()
    }
    const onPointerDown = (e) => {
      if (flyoutRef.current?.contains(e.target)) return
      const sidebarEl = document.getElementById('app-sidebar')
      if (sidebarEl?.contains(e.target)) return
      closeFlyoutNow()
    }
    const onResize = () => closeFlyoutNow()
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('resize', onResize)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', onResize)
      document.removeEventListener('pointerdown', onPointerDown)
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
    if (!to) return

    const current = Array.isArray(favorites) ? favorites : []
    const exists = current.includes(to)
    let next

    if (exists) {
      next = current.filter((f) => f !== to)
    } else {
      const validPaths = allNavItems.length > 0 ? new Set(allNavItems.map((it) => it.to)) : null
      const cleaned = validPaths ? current.filter((f) => validPaths.has(f)) : current
      if (cleaned.length >= MAX_FAVORITES) {
        toast.info(
          'Límite de accesos rápidos',
          `Puedes fijar hasta ${MAX_FAVORITES} accesos rápidos. Quita uno para fijar otro.`
        )
        return
      }
      next = [...cleaned, to]
      setFavsOpen(true)
    }

    setFavorites(next)
    writeJsonStorage(FAVORITES_KEY, next)
    window.dispatchEvent(new CustomEvent(FAVORITES_EVENT, { detail: next }))
  }

  const favoriteItems = useMemo(() => {
    const byPath = new Map(allNavItems.map((it) => [it.to, it]))
    return favorites.map((path) => byPath.get(path)).filter(Boolean)
  }, [favorites, allNavItems])

  const flyoutItems = useMemo(() => {
    if (!flyout) return []
    if (flyout.id === 'favorites') return favoriteItems
    if (flyout.id === 'configuracion') return configNav?.items || []
    return sections.find((s) => s.id === flyout.id)?.items || []
  }, [flyout, favoriteItems, configNav, sections])

  useEffect(() => {
    if (flyout && flyoutItems.length === 0) {
      closeFlyoutNow()
    }
  }, [flyout, flyoutItems, closeFlyoutNow])

  const isConfigActive = useMemo(() => {
    if (isPathMatch(pathname, '/configuracion') || isPathMatch(pathname, '/permisos')) {
      return true
    }
    return Boolean(configNav?.items?.some((it) => isPathMatch(pathname, it.to)))
  }, [pathname, configNav])

  const openFlyout = (e, data, trigger = 'hover') => {
    if (!isCollapsed || !data?.items?.length) return
    clearFlyoutTimer()
    const rect = e.currentTarget.getBoundingClientRect()
    const estimatedHeight = Math.min(window.innerHeight - 24, 52 + data.items.length * 38)
    const top = Math.max(8, Math.min(rect.top - 4, window.innerHeight - estimatedHeight - 12))
    const left = Math.min(rect.right + 10, Math.max(8, window.innerWidth - 252))
    setFlyout({
      id: data.id,
      title: data.title,
      headerTo: data.headerTo || null,
      trigger,
      left,
      top
    })
  }

  const toggleFlyout = (e, data) => {
    if (flyout?.id === data.id && flyout?.trigger === 'click') {
      closeFlyoutNow()
    } else {
      openFlyout(e, data, 'click')
    }
  }

  const handleRailPointerDown = (e) => {
    lastPointerTypeRef.current = e.pointerType || 'mouse'
  }

  const handleRailPointerEnter = (e, data) => {
    if (e.pointerType !== 'mouse') return
    openFlyout(e, data, 'hover')
  }

  const handleRailPointerLeave = (e) => {
    if (e.pointerType !== 'mouse') return
    scheduleFlyoutClose()
  }

  const handleLinkClick = () => {
    closeFlyoutNow()
    if (mobileOpen) onClose()
  }

  const renderFavButton = (to, isFav, alwaysVisible = false) => (
    <button
      type="button"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => toggleFavorite(e, to)}
      className={`absolute right-1.5 top-1/2 -translate-y-1/2 z-10 p-1.5 touch-manipulation cursor-pointer transition-opacity ${
        alwaysVisible || isFav
          ? 'opacity-100 text-amber-300 hover:text-amber-200'
          : 'fav-btn-idle text-white/70 hover:text-amber-300'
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
        <nav
          onScroll={isCollapsed ? closeFlyoutNow : undefined}
          className="flex-1 px-2.5 py-3 overflow-y-auto space-y-1"
        >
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
                    onPointerDown={handleRailPointerDown}
                    onPointerEnter={(e) =>
                      handleRailPointerEnter(e, {
                        id: 'favorites',
                        title: 'Accesos rápidos',
                        items: favoriteItems
                      })
                    }
                    onPointerLeave={handleRailPointerLeave}
                    onClick={(e) =>
                      toggleFlyout(e, {
                        id: 'favorites',
                        title: 'Accesos rápidos',
                        items: favoriteItems
                      })
                    }
                    className={`h-11 w-11 mx-auto rounded-xl flex items-center justify-center touch-manipulation transition-colors cursor-pointer ${
                      flyout?.id === 'favorites'
                        ? 'bg-white/15 text-amber-300'
                        : 'text-amber-300/90 hover:bg-white/10 hover:text-amber-200'
                    }`}
                    title="Accesos rápidos"
                    aria-label="Accesos rápidos"
                    aria-expanded={flyout?.id === 'favorites'}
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
                      onPointerEnter={(e) => {
                        if (e.pointerType === 'mouse') closeFlyoutNow()
                      }}
                      onClick={handleLinkClick}
                      title={section.title}
                      aria-label={section.title}
                      className={({ isActive }) =>
                        `h-11 w-11 mx-auto rounded-xl flex items-center justify-center touch-manipulation transition-colors ${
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
                    onPointerDown={handleRailPointerDown}
                    onPointerEnter={(e) =>
                      handleRailPointerEnter(e, {
                        id: section.id,
                        title: section.title,
                        items: section.items
                      })
                    }
                    onPointerLeave={handleRailPointerLeave}
                    onClick={(e) =>
                      toggleFlyout(e, {
                        id: section.id,
                        title: section.title,
                        items: section.items
                      })
                    }
                    className={`relative h-11 w-11 mx-auto rounded-xl flex items-center justify-center touch-manipulation transition-colors cursor-pointer ${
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
                              `nav-link pr-8 ${isActive ? 'is-active' : ''}`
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
                          `nav-link pr-8 ${isActive ? 'is-active' : ''}`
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
                                    `nav-link pr-8 ${isActive ? 'is-active' : ''}`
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
                onPointerDown={handleRailPointerDown}
                onPointerEnter={(e) =>
                  handleRailPointerEnter(e, {
                    id: 'configuracion',
                    title: configNav?.title || 'Configuración',
                    headerTo: '/configuracion',
                    items: configNav?.items || []
                  })
                }
                onPointerLeave={handleRailPointerLeave}
                onClick={(e) => {
                  const cfgItems = configNav?.items || []
                  if (lastPointerTypeRef.current !== 'mouse' && cfgItems.length > 0) {
                    toggleFlyout(e, {
                      id: 'configuracion',
                      title: configNav?.title || 'Configuración',
                      headerTo: '/configuracion',
                      items: cfgItems
                    })
                    return
                  }
                  closeFlyoutNow()
                  navigate('/configuracion')
                }}
                className={`h-11 w-11 mx-auto rounded-xl flex items-center justify-center touch-manipulation transition-colors cursor-pointer ${
                  isConfigActive
                    ? 'bg-[#01a59c] text-white shadow-md'
                    : flyout?.id === 'configuracion'
                      ? 'bg-white/15 text-white'
                      : 'text-white/75 hover:bg-white/10 hover:text-white'
                }`}
                title="Configuración"
                aria-label="Configuración"
                aria-expanded={configNav?.items?.length ? flyout?.id === 'configuracion' : undefined}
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
        flyoutItems.length > 0 &&
        createPortal(
          <div
            ref={flyoutRef}
            onPointerEnter={(e) => {
              if (e.pointerType === 'mouse') clearFlyoutTimer()
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === 'mouse') scheduleFlyoutClose()
            }}
            style={{ top: flyout.top, left: flyout.left }}
            className="sidebar-flyout fixed z-[9990] w-60 max-w-[calc(100vw-5.5rem)] max-h-[calc(100dvh-24px)] overflow-y-auto rounded-xl p-2 text-white"
            role="menu"
            aria-label={flyout.title}
          >
            <div className="px-2.5 py-1.5 mb-1 border-b border-white/10 flex items-center justify-between gap-2">
              {flyout.headerTo ? (
                <NavLink
                  to={flyout.headerTo}
                  onClick={handleLinkClick}
                  className="text-xs font-bold uppercase tracking-wider text-white/95 hover:text-white truncate flex items-center gap-1.5 min-w-0"
                >
                  <span className="truncate">{flyout.title}</span>
                  <span className="text-[10px] font-medium normal-case tracking-normal text-teal-200/90 shrink-0">
                    Ver todo
                  </span>
                </NavLink>
              ) : (
                <span className="text-xs font-bold uppercase tracking-wider text-white/95 truncate">
                  {flyout.title}
                </span>
              )}
              <button
                type="button"
                onClick={closeFlyoutNow}
                className="p-1 rounded-lg text-white/65 hover:text-white hover:bg-white/10 cursor-pointer touch-manipulation shrink-0"
                aria-label="Cerrar submenú"
                title="Cerrar"
              >
                <XMarkIcon className="h-4 w-4" />
              </button>
            </div>

            <ul className="space-y-0.5">
              {flyoutItems.map(({ to, icon: ItemIcon, label }) => {
                const isFav = favorites.includes(to)
                return (
                  <li key={`flyout-${to}`} className="group/item relative">
                    <NavLink
                      to={to}
                      onClick={handleLinkClick}
                      className={({ isActive }) =>
                        `nav-link pr-8 ${isActive ? 'is-active' : ''}`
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
