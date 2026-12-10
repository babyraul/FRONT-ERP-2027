import {
  HomeIcon,
  CubeIcon,
  UsersIcon,
  ShoppingCartIcon,
  UserGroupIcon,
  DocumentChartBarIcon,
  Cog6ToothIcon,
  BuildingOfficeIcon,
  MapPinIcon,
  Square3Stack3DIcon,
  FolderIcon,
  TruckIcon,
  BanknotesIcon,
  SparklesIcon,
  DocumentTextIcon,
  ArchiveBoxIcon,
  ClipboardDocumentListIcon,
  ShieldCheckIcon,
  ReceiptPercentIcon,
  ShoppingBagIcon,
  TagIcon
} from '@heroicons/react/24/outline'

export const FAVORITES_KEY = 'erp-nav-favorites'
export const RECENTS_KEY = 'erp-nav-recents'
export const ACTIVE_SECTION_KEY = 'erp-nav-active-section'
export const FAVORITES_EVENT = 'erp-nav-favorites-changed'
export const MAX_FAVORITES = 8
export const MAX_RECENTS = 5

export function readJsonStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

export function writeJsonStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignorar errores de almacenamiento (modo privado o cuota excedida)
  }
}

export function readStringArrayStorage(key) {
  const raw = readJsonStorage(key, [])
  return Array.isArray(raw)
    ? [...new Set(raw.filter((v) => typeof v === 'string' && v.trim() !== ''))]
    : []
}

const normalizeRoute = (ruta, fallback = null) => {
  const raw = String(ruta ?? '').trim()
  if (!raw) return fallback
  return raw.startsWith('/') ? raw : `/${raw}`
}

const LOWERCASE_WORDS = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y', 'en', 'por', 'para', 'a'])
const ACRONYM_WORDS = new Set(['POS', 'SUNAT', 'ERP', 'IGV', 'XML', 'PDF', 'CRM', 'RRHH', 'SKU'])

/**
 * Convierte etiquetas completamente en MAYÚSCULAS a Title Case legible,
 * respetando preposiciones en español, siglas conocidas y textos ya mixtos.
 */
export function formatNavLabel(raw = '') {
  const str = String(raw ?? '').trim()
  if (!str) return ''
  const isAllUpper = str === str.toUpperCase() && str !== str.toLowerCase()
  if (!isAllUpper) return str

  return str
    .split(/\s+/)
    .map((word, idx) => {
      const upper = word.toUpperCase()
      if (ACRONYM_WORDS.has(upper)) return upper
      const lower = word.toLowerCase()
      if (idx > 0 && LOWERCASE_WORDS.has(lower)) return lower
      return lower.charAt(0).toUpperCase() + lower.slice(1)
    })
    .join(' ')
}

/**
 * Mapa unificado de íconos Heroicons por código/nombre de módulo.
 */
export function getIconForModule(codigoOrName = '') {
  const code = String(codigoOrName).toUpperCase()
  if (code.includes('FACTURACION') || code.includes('SUNAT')) return DocumentTextIcon
  if (code.includes('PREVENTA')) return ClipboardDocumentListIcon
  if (code.includes('VALE')) return ReceiptPercentIcon
  if (code.includes('VENTAS') || code.includes('VENDER')) return ShoppingCartIcon
  if (code.includes('CAJA')) return BanknotesIcon
  if (code.includes('COMBO')) return SparklesIcon
  if (code.includes('PRECIO')) return TagIcon
  if (code.includes('STOCK') || code.includes('KARDEX') || code.includes('MOVALMACEN')) return ArchiveBoxIcon
  if (code.includes('COMPRA')) return ShoppingBagIcon
  if (code.includes('PRODUCTOS') || code.includes('CATALOGOS')) return CubeIcon
  if (code.includes('CLIENTES')) return UsersIcon
  if (code.includes('PROVEEDOR')) return TruckIcon
  if (code.includes('REPORTES')) return DocumentChartBarIcon
  if (code.includes('USUARIOS')) return UserGroupIcon
  if (code.includes('ROLES') || code.includes('PERMISOS')) return ShieldCheckIcon
  if (code.includes('EMPRESAS')) return BuildingOfficeIcon
  if (code.includes('SUCURSALES') || code.includes('ALMACEN')) return MapPinIcon
  if (code.includes('MODULOS') || code.includes('ADMINISTRACION')) return Square3Stack3DIcon
  if (code.includes('CONFIGURACION')) return Cog6ToothIcon
  if (code.includes('DASHBOARD') || code.includes('PRINCIPAL')) return HomeIcon
  return FolderIcon
}

/**
 * Construye secciones normalizadas y una lista plana de ítems para Sidebar, Breadcrumb y Ctrl+K.
 */
export function buildNavData(menu = [], user = null, { includeConfig = false } = {}) {
  if (!Array.isArray(menu)) return { sections: [], flatItems: [] }

  const filtered = includeConfig ? menu : menu.filter((m) => m.codigo !== 'CONFIGURACION')

  const sections = filtered.map((root) => {
    const title = formatNavLabel(root.nombre)
    return {
      id: root.id,
      title,
      codigo: root.codigo,
      ruta: normalizeRoute(root.ruta, null),
      icon: getIconForModule(root.codigo || root.nombre),
      items: (root.items || []).map((child) => ({
        id: child.id,
        to: normalizeRoute(child.ruta, `/${String(child.codigo || '').toLowerCase()}`),
        icon: getIconForModule(child.codigo || child.nombre),
        label: formatNavLabel(child.nombre),
        codigo: child.codigo || '',
        sectionTitle: title
      }))
    }
  })

  const hasDashboard = sections.some(
    (s) => s.ruta === '/dashboard' || s.items.some((i) => i.to === '/dashboard')
  )
  if (!hasDashboard && user) {
    sections.unshift({
      id: 'dashboard-root',
      title: 'Dashboard',
      codigo: 'DASHBOARD',
      ruta: '/dashboard',
      icon: HomeIcon,
      items: []
    })
  }

  const flatItems = []
  sections.forEach((sec) => {
    if (sec.items.length === 0 && sec.ruta) {
      flatItems.push({
        id: sec.id,
        to: sec.ruta,
        icon: sec.icon,
        label: sec.title,
        codigo: sec.codigo || '',
        sectionTitle: sec.codigo === 'DASHBOARD' ? 'Principal' : sec.title
      })
    } else {
      sec.items.forEach((it) => flatItems.push(it))
    }
  })

  return { sections, flatItems }
}

const EXTRA_ROUTE_LABELS = {
  '/precios': { sectionTitle: 'Catálogos', label: 'Precios Masivos' },
  '/consulta-precios': { sectionTitle: 'Catálogos', label: 'Consultador de Precios' },
  '/vender/pagar': { sectionTitle: 'Ventas', label: 'Cobrar Pedido' },
  '/pagar': { sectionTitle: 'Ventas', label: 'Cobrar Pedido' },
  '/configuracion': { sectionTitle: 'Administración', label: 'Configuración' }
}

export function resolveBreadcrumb(pathname, flatItems = []) {
  if (pathname === '/dashboard') return { sectionTitle: 'Principal', label: 'Dashboard' }
  if (EXTRA_ROUTE_LABELS[pathname]) return EXTRA_ROUTE_LABELS[pathname]
  const exact = flatItems.find((it) => it.to === pathname)
  if (exact) return { sectionTitle: exact.sectionTitle, label: exact.label }
  const prefix = flatItems.find((it) => it.to !== '/' && pathname.startsWith(`${it.to}/`))
  if (prefix) return { sectionTitle: prefix.sectionTitle, label: prefix.label }
  return null
}
