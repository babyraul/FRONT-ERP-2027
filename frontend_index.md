# 🌐 Mapa de Arquitectura Frontend — Sistema Market Admin (pERP-2027)

> **Documento:** Mapa conceptual, árbol modular, rutas de pantallas, componentes UI, estado global, clientes API y paridad con Backend.  
> **Proyecto:** pERP-2027 · Frontend (`FRONT` — `sistema-market-admin`)  
> **Stack Principal:** React 18 · Vite 5 · Tailwind CSS 3 · React Router v6 · Zustand 4 · Axios · TanStack React Table v8 · Recharts 2 · SheetJS (`xlsx`) · jsPDF / AutoTable · QRCode · Rive Canvas · Lucide React / Heroicons · Vitest 2 + Testing Library

---

## 📋 Tabla de Contenidos
1. [Estructura del Árbol de Directorios y Propósito](#1--estructura-del-árbol-de-directorios-y-propósito)
2. [Mapa de Rutas de las Pantallas (Routing y Seguridad RBAC)](#2--mapa-de-rutas-de-las-pantallas-routing-y-seguridad-rbac)
3. [Índice de Componentes Principales, Modales y Hooks](#3--índice-de-componentes-principales-modales-y-hooks)
4. [Gestión del Estado Global (Zustand)](#4--gestión-del-estado-global-zustand)
5. [Servicios, Clientes API y Variables de Entorno](#5--servicios-clientes-api-y-variables-de-entorno)
6. [Estado de Paridad Frontend vs Backend (`BACK`)](#6--estado-de-paridad-frontend-vs-backend-back)
7. [Referencias Técnicas Complementarias](#7--referencias-técnicas-complementarias)

---

## 1. 📁 Estructura del Árbol de Directorios y Propósito

```text
FRONT/
├── .env                              # Variables de entorno activas de Vite (ignorado en git)
├── .gitignore                        # Exclusiones de control de versiones
├── AGENTS.md                         # Instrucciones y convenciones para agentes
├── DOCUMENTACION_SEGURIDAD.md        # Especificación de seguridad, RBAC y rutas protegidas
├── ERPEstructuraDB.txt               # Referencia documental de estructura de tablas del ERP
├── ESTADO_DEL_PROYECTO.md            # Registro de estado y avance de módulos del ERP
├── ReglasERP.txt                     # Catálogo maestro de reglas de negocio y arquitectura (R01–R234)
├── eslint.config.js                  # Configuración de ESLint (flat config para React/Vite)
├── frontend_index.md                 # Este documento de arquitectura y referencia técnica
├── README.md                         # Guía rápida del proyecto frontend
├── index.html                        # Plantilla HTML raíz
├── package.json                      # Dependencias y scripts (dev, build, preview, server, test, lint)
├── package-lock.json                 # Bloqueo determinista de dependencias
├── postcss.config.js                 # Configuración de PostCSS para Tailwind CSS
├── tailwind.config.js                # Tema, paleta corporativa y extensiones de Tailwind
├── vite.config.js                    # Configuración de Vite (puerto 5175, proxy y Vitest jsdom)
│
├── docs/                             # Guías técnicas de UI y patrones de interacción
│   └── MODAL_ACTION_SECTION_GUIDE.md # Guía del patrón Modal / Drawer / Inline ActionSection
│
├── public/                           # Activos estáticos servidos directamente por el navegador
│   ├── icon.ico                      # Favicon del sistema
│   └── images/                       # Logos corporativos, fondos y medios de pago (Yape, Plin, Visa, etc.)
│
├── server/                           # Microservicio auxiliar Node.js para envío de correos
│   ├── .env.example                  # Plantilla de configuración SMTP y puerto del microservicio
│   ├── emailServer.js                # Servidor Express + Nodemailer (puerto 3001)
│   ├── package.json
│   └── package-lock.json
│
├── tests/                            # Suite de pruebas automatizadas (Vitest + Testing Library)
│   ├── setup.js                      # Inicialización de jsdom y @testing-library/jest-dom
│   └── unit/
│       └── RolPermisosModal.test.jsx # Pruebas unitarias de la matriz de permisos por rol
│
└── src/                              # Código fuente principal de la aplicación React
    ├── App.jsx                       # Componente raíz (RouterProvider + ToastContainer + inicialización)
    ├── main.jsx                      # Entrypoint de Vite (ReactDOM.createRoot)
    ├── index.css                     # Estilos globales, variables de tema y directivas Tailwind
    │
    ├── components/                   # Componentes transversales de layout y UI
    │   ├── ThemeToggle.jsx           # Botón selector de tema claro/oscuro
    │   ├── layout/                   # Layout, Navbar, Sidebar, ProtectedRoute y menuUtils
    │   └── ui/                       # Primitivos reutilizables (DataTable, Modal, ActionSection, Can, etc.)
    │
    ├── hooks/                        # Hooks globales personalizados
    │   ├── usePermission.js          # Validación RBAC y flags de empresa en tiempo constante O(1)
    │   ├── useRefresh.js             # Hook estándar de recarga anti-doble clic con duración mínima (350ms)
    │   └── useTheme.js               # Gestión reactiva de modo claro/oscuro en localStorage
    │
    ├── router/                       # Enrutador declarativo central
    │   └── index.jsx                 # Definición de rutas con createBrowserRouter y RouteErrorBoundary
    │
    ├── store/                        # Estado global con Zustand
    │   ├── useAuthStore.js           # Sesión JWT, usuario, conmutación de sede y árbol de menú
    │   ├── useFactoresStore.js       # Factores de conversión PRECIO (x100) y VOLUMEN (x1,000,000)
    │   ├── useNotificationStore.js   # Cola en memoria para notificaciones toast emergentes
    │   ├── usePrintCacheStore.js     # Caché en memoria de contexto emisor (empresa, sucursal, turno), logos por RUC y clientes frecuentes
    │   ├── useProductosStore.js      # Estado en memoria de productos (usado en Dashboard/Reportes)
    │   ├── useClientesStore.js       # Estado en memoria de clientes (usado en Dashboard/Reportes)
    │   ├── useVentasStore.js         # Estado en memoria de ventas (usado en Dashboard/Reportes)
    │   └── useUsuariosStore.js       # Estado auxiliar en memoria de usuarios
    │
    ├── utils/                        # Clientes HTTP, impresión térmica/A4, exportación y catálogos
    │   ├── api.js                    # Instancia centralizada de Axios con interceptores JWT / 401
    │   ├── A4VentaPrint.js           # Generador PDF A4 de comprobantes con jsPDF, jspdf-autotable y QR
    │   ├── ClasesImpresion.js        # Primitivas Style, Section y DynamicSection para maquetación PDF
    │   ├── exportExcel.js            # Exportación a Excel (.xlsx) y formateadores de moneda
    │   ├── Operaciones.js            # Utilidades de cálculos comerciales y redondeo
    │   ├── printBlob.js              # Impresión silenciosa vía iframe + doc.autoPrint() para blobs jsPDF
    │   ├── tablasFijas.js            # Servicio de consulta para 18 catálogos maestros y SUNAT
    │   ├── ticketPrint.js            # Generador de impresión térmica genérica / pre-cuenta
    │   ├── ticketVentaPrint.js       # Generador de ticket térmico para comprobantes de venta
    │   ├── toast.js                  # Helper imperativo para disparar notificaciones toast
    │   ├── unidades.js               # Helpers de presentación y formato de unidades de medida
    │   ├── ventaPrintMapper.js       # Mapeo unificado Venta/Empresa/Sucursal/Turno para Ticket y A4
    │   ├── xmlUblParser.js           # Parser nativo XML UBL 2.1 SUNAT con DOMParser (Compras y Caja Chica)
    │   └── (legado)                  # Plantillas de referencia sin uso activo: movAlmaTicket.js, notasCDpdf.js, ticketDataCaja.js
    │
    └── modules/                      # 🏛️ Módulos por Dominios de Negocio
        ├── auth/                     # Autenticación (Login.jsx, AuthBackground.jsx)
        ├── caja/                     # Operación de turnos, movimientos manuales y arqueos de caja
        ├── cajaChica/                # Fondos fijos, sesiones, gastos, vales por rendir, reposiciones, arqueo y hoja de rendición
        ├── clientes/                 # Directorio comercial de clientes y líneas de crédito
        ├── combos/                   # Paquetes promocionales y composición dinámica
        ├── compras/                  # Compras Enterprise, XML UBL 2.1, PDF Gemini AI, homologación SKU, procesamiento financiero y suite SIRE RCE SUNAT
        ├── cuentasPorCobrar/         # Cartera de créditos CxC, cobros, abonos parciales, reprogramación, aging y auditoría
        ├── cuentasPorPagar/          # Cartera de obligaciones CxP, pagos, pago masivo, reprogramación, extornos, aging y auditoría
        ├── dashboard/                # Panel principal de KPIs y gráficos con Recharts
        ├── facturacion/              # Facturación Electrónica SUNAT / OSE (transmisión, dry-run, comunicación y consulta de bajas)
        ├── gestionVentas/            # Listado de ventas, vales, preventas y lector de código de barras
        ├── guias/                    # Guías de Remisión Electrónica (09/31), transporte privado/público, ubigeos y PDF/Excel
        ├── manager/                  # Administración multi-tenant (empresas, sedes, almacenes, cajas, cajas chicas, bancos, roles, permisos especiales, usuarios, módulos, config, comunicaciones WhatsApp)
        ├── movimientosAlmacen/       # Ingresos/salidas de almacén, transferencias en tránsito, lotes, crédito, auditoría e impresión
        ├── notificaciones/           # Campana y bandeja desplegable de notificaciones in-app
        ├── productos/                # Catálogo de productos, presentaciones, carga masiva y consultador
        ├── proveedores/              # Directorio de proveedores con consulta RUC SUNAT
        ├── reportes/                 # Generación y exportación de reportes a Excel
        ├── stock/                    # Saldos de stock actual, ajustes, carga masiva, reinicio y kárdex físico
        └── vender/                   # Punto de Venta (POS), búsqueda inteligente, carrito y pantalla de cobro
```

### Propósito Detallado de Cada Carpeta Clave

| Carpeta | Propósito / Responsabilidad |
| :--- | :--- |
| `public/` | Archivos estáticos accesibles por el navegador (favicon, logotipos de MiFacturaPerú e íconos de métodos de pago). |
| `server/` | Microservicio auxiliar Express + Nodemailer para envío de correos transaccionales (`/api/email/send` en puerto `3001`). |
| `src/components/layout/` | Estructura base de navegación: `Layout`, `Navbar`, `Sidebar`, `ProtectedRoute` y normalizador de árbol `menuUtils`. |
| `src/components/ui/` | Sistema de diseño interno: tablas (`DataTable`), modales/drawers/secciones inline (`Modal`, `ActionSection`, `ModalConfirmacion`), menús flotantes (`FloatingMenu`, `RowActionMenu`), resúmenes/estados (`KpiSummary`, `ListSkeleton`), permisos declarativos (`Can`), filtros de fecha (`DateRangeFilter`, `dateRangeUtils`), selectores buscables (`SearchableSelect`), errores (`ErrorBoundary`) y toasts (`ToastContainer`). |
| `src/hooks/` | Hooks globales: `usePermission.js` (evaluación $O(1)$ de permisos RBAC y flags de configuración), `useRefresh.js` (recarga estándar con bloqueo concurrente) y `useTheme.js` (modo claro/oscuro). |
| `src/modules/` | Módulos verticales del ERP; cada dominio agrupa sus páginas (`pages/`), controladores de API (`controllers/` o `controller/`), componentes (`components/`) y hooks/stores locales. |
| `src/router/` | Enrutamiento declarativo con `createBrowserRouter`, límites de error por ruta y guardias de autorización. |
| `src/store/` | Stores globales con Zustand para sesión persistente, factores numéricos, caché de impresión (`usePrintCacheStore`), notificaciones toast y caché local. |
| `src/utils/` | Cliente Axios (`api.js`), cálculos (`Operaciones.js`), catálogos SUNAT (`tablasFijas.js`), impresión PDF A4/Ticket (`A4VentaPrint.js`, `ClasesImpresion.js`, `ventaPrintMapper.js`, `printBlob.js`, `ticketPrint.js`, `ticketVentaPrint.js`), parser XML UBL 2.1 (`xmlUblParser.js`), unidades (`unidades.js`), Excel (`exportExcel.js`) y alertas (`toast.js`). |
| `tests/` | Pruebas unitarias de componentes y flujos críticos con Vitest y `@testing-library/react`. |

---

## 2. 🗺️ Mapa de Rutas de las Pantallas (Routing y Seguridad RBAC)

La navegación está centralizada en [`src/router/index.jsx`](src/router/index.jsx) usando `createBrowserRouter` de `react-router-dom`. Tanto `/login` como el árbol raíz `/` cuentan con `errorElement: <RouteErrorBoundary />`.

| Ruta (Path) | Componente / Página | Nivel de Acceso / Protección | Descripción Funcional |
| :--- | :--- | :--- | :--- |
| `/login` | `<Login />` (`modules/auth`) | Pública | Formulario de inicio de sesión con fondo interactivo Canvas (`<AuthBackground />`). |
| `/` | `<Navigate to="/dashboard" />` | Sesión en `<Layout />` | Redirección automática a la vista principal del dashboard. |
| `/dashboard` | `<Dashboard />` (`modules/dashboard`) | Dentro de `<Layout />` | Tarjetas KPI y gráficos estadísticos de ventas con Recharts. |
| `/vender` | `<Vender />` (`modules/vender`) | Dentro de `<Layout />` | Punto de Venta (POS) con matriz de flags (`R206`–`R209`), tarifas escalonadas (`R208`), flags de empresa (`VENDER_CON_STOCK_NEGATIVO`, `VENTAS_OCULTAR_BOTON_VALE`, `R222`, `R234`), carrito y pre-ventas. |
| `/vender/pagar`, `/pagar` | `<Pagar />` (`modules/vender`) | Dentro de `<Layout />` | Liquidación y cobro multipago, selección de comprobante fiscal y emisión atómica. |
| `/productos` | `<Productos />` (`modules/productos`) | Dentro de `<Layout />` | Catálogo de productos, presentaciones, carga masiva Excel, filtros y kárdex por ítem. |
| `/consultar-precios` | `<ConsultadorPrecios />` (`modules/productos`) | `<ProtectedRoute requirePermission="precios.ver">` | Lista y consultador rápido de precios por código de barras o descripción (módulo `PRECIOS`). |
| `/consulta-precios`, `/precios` | `<Navigate to="/consultar-precios" />` | Redirección en `<Layout />` | Alias heredados redirigidos a la ruta canónica `/consultar-precios`. |
| `/combos` | `<Combos />` (`modules/combos`) | Dentro de `<Layout />` | Gestión de combos promocionales, stock virtual dinámico y edición de componentes. |
| `/stock` | `<Stock />` (`modules/stock`) | `<ProtectedRoute requirePermission="stock.ver">` | Saldos de stock actual por almacén, ajustes manuales, carga masiva, reinicio a cero y kárdex físico. |
| `/movalmacen` | `<MovimientosAlmacen />` (`modules/movimientosAlmacen`) | `<ProtectedRoute>` (`movalmacen.ver`) | Gestión de ingresos y salidas de almacén, lotes, condiciones de crédito, auditoría e impresión. |
| `/clientes` | `<Clientes />` (`modules/clientes`) | `<ProtectedRoute>` (`clientes.ver`) | Directorio de clientes con consulta RUC/DNI, control de línea de crédito y exportación Excel. |
| `/cajas` | `<Caja />` (`modules/caja`) | `<ProtectedRoute requirePermission="cajas.ver">` | Operación diaria de turnos POS: apertura (`caja.aperturar_caja`, `R217`), cajas abiertas (`caja.listar_cajas_abiertas`, `R218`), ingresos/egresos con anulación lógica (`R212`), auditoría (`R215`), Cierre a Ciegas (`R213`) e `Idempotency-Key` (`R211`). |
| `/caja-chica` | `<CajaChica />` (`modules/cajaChica`) | `<ProtectedRoute requirePermission="caja_chica.ver">` | Operación diaria de Caja Chica: apertura/cierre de sesión con arqueo a ciegas, egresos XML/adjuntos, vales por rendir, reposiciones 1-clic, revisión, puente a Compras y Hoja de Rendición. |
| `/listventas` | `<Ventas />` (`modules/gestionVentas`) | Dentro de `<Layout />` | Lista General informativa de ventas (`R220`, sin botón de anulación directa); controla filtro de vales (`listventas.incluir_vales`), tarjetas (`listventas.ver_totales`), columna total (`listventas.ver_columna_total`) y pagos (`listventas.ver_info_pagos`). |
| `/facturacion`, `/listfacturacion` | `<Facturacion />` (`modules/facturacion`) | `<ProtectedRoute>` (`facturacion.ver` / `listfacturacion.ver`) | Bandeja de comprobantes electrónicos con transmisión a SUNAT/OSE, envío masivo, dry-run, bajas y permisos granulares (`facturacion.cambiar_fechas`, `ver_totales`, `ver_columna_totales`, `ver_info_pagos`, `exportar_reporte`, `R221`). |
| `/guias`, `/guias-remision` | `<GuiasRemision />` (`modules/guias`) | `<ProtectedRoute requirePermission="guias.ver">` | Emisión, consulta, sincronización de estado SUNAT, impresión PDF, auditoría y anulación de Guías de Remisión (09/31). |
| `/vales`, `/listvales` | `<Vales />` (`modules/gestionVentas`) | Dentro de `<Layout />` | Histórico y gestión de vales / notas de venta internas con filtros de rango de fechas. |
| `/gespreventas` | `<Preventas />` (`modules/gestionVentas`) | Dentro de `<Layout />` | Bandeja de órdenes de pre-venta pendientes de cobro, edición, escaneo por código y anulación (soporta código de seguridad con `gespreventas.exigir_eliminacion_con_codigo`, `R219`). |
| `/cuecobrar`, `/cuentas-por-cobrar` | `<CuentasPorCobrar />` (`modules/cuentasPorCobrar`) | `<ProtectedRoute requirePermission="cuecobrar.ver">` | Cartera de Cuentas por Cobrar, aging de saldos, cobro total/parcial, reprogramación, extorno y exportación Excel. |
| `/cuepagar`, `/cuentas-por-pagar` | `<CuentasPorPagar />` (`modules/cuentasPorPagar`) | `<ProtectedRoute requirePermission="cuepagar.ver">` | Cartera de Cuentas por Pagar, aging de saldos, pago individual y masivo, reprogramación, extorno y exportación Excel/PDF. |
| `/compras`, `/listcompras` | `<Compras />` (`modules/compras`) | `<ProtectedRoute requirePermission="listcompras.ver">` | Gestión de Compras formales/informales, XML UBL 2.1, lectura PDF con Gemini AI, procesamiento financiero (`PENDIENTE` → `ACEPTADO`, `R64`), detracción SPOT, recepción en almacén, flujo inverso, NC (07) y pestaña unificada `Conciliación SIRE` (`R224`–`R229`). |
| `/reportes` | `<Reportes />` (`modules/reportes`) | Dentro de `<Layout />` | Generador de reportes tabulares de ventas, inventario y clientes con descarga a Excel. |
| `/proveedores` | `<Proveedores />` (`modules/proveedores`) | `<ProtectedRoute>` (`proveedores.ver`) | Directorio de proveedores comerciales con validación y autocompletado RUC SUNAT. |
| `/usuarios` | `<Usuarios />` (`modules/manager`) | `<ProtectedRoute>` (`usuarios.ver`) | Administración de usuarios y asignación de accesos multi-tenant (empresa + sucursal + rol). |
| `/configuracion` | `<Configuracion />` (`modules/manager`) | `<ProtectedRoute>` (ruta base autenticada) | Catálogo maestro de flags y preferencias del sistema. |
| `/empresas` | `<Empresas />` (`modules/manager`) | `<ProtectedRoute>` (`empresas.ver`) | Gestión de empresas multi-tenant, módulos habilitados y flags de configuración por empresa. |
| `/sucursales` | `<Sucursales />` (`modules/manager`) | `<ProtectedRoute>` (`sucursales.ver`) | Registro y configuración de sucursales/sedes, ubigeo y credenciales SIRE. |
| `/almacenes` | `<Almacenes />` (`modules/manager`) | `<ProtectedRoute>` (`almacenes.ver`) | Mantenimiento de almacenes físicos con selección obligatoria de sucursal vía `<SearchableSelect />` (`R231`). |
| `/caja` | `<Cajas />` (`modules/manager`) | `<ProtectedRoute requirePermission="caja.ver">` | Configuración administrativa de cajas físicas, asignación multi-usuario (`usuarios_asignados`, `R232`), validación de serie (`R38B`/`R38C`) e `identificador_caja` (`R233`). |
| `/cajas-chicas` | `<CajasChicas />` (`modules/manager`) | `<ProtectedRoute requirePermission="caja_chica.administrar">` | Administración en Manager de fondos fijos de Caja Chica (identificador único, responsable, políticas) y categorías operativas de gasto (`R204`). |
| `/bancos` | `<Bancos />` (`modules/manager`) | `<ProtectedRoute requirePermission="bancos.ver">` | Gestión administrativa de cuentas bancarias por sucursal (moneda `PEN`/`USD`, CCI 20 dígitos, detracción solo `PEN`, unicidad e inactivación lógica, `R203`–`R205`). |
| `/modulos` | `<Modulos />` (`modules/manager`) | `<ProtectedRoute>` (`modulos.ver`) | Administración del árbol jerárquico de módulos, menús y acciones del ERP. |
| `/roles` | `<Roles />` (`modules/manager`) | `<ProtectedRoute>` (`roles.ver`) | Gestión de roles por jerarquía y asignación granular de permisos RBAC. |
| `/permisos` | `<PermisosEspeciales />` (`modules/manager`) | `<ProtectedRoute requirePermission="roles.ver">` | Catálogo centralizado CRUD y sincronización de Permisos Especiales (`R10B`). |
| `/comunicaciones` | `<Comunicaciones />` (`modules/manager`) | `<ProtectedRoute requirePermission="comunicaciones.ver">` | Monitor y cola de envíos WhatsApp, reintentos, sincronización de estados, envío de prueba y configuración de instancias Evolution API. |

> **Mecanismo Real de `<ProtectedRoute />` ([`src/components/layout/ProtectedRoute.jsx`](src/components/layout/ProtectedRoute.jsx)):**  
> 1. Verifica sesión activa (`isAuthenticated` y `user` en `useAuthStore`); de lo contrario redirige a `/login`.  
> 2. Si recibe `requireSuperAdmin`, exige `user.es_super_admin === true`.  
> 3. Si la ruta no pertenece a la lista blanca base (`['dashboard', 'perfil', 'configuracion', '']`), evalúa en tiempo constante $O(1)$ mediante `usePermission()` el permiso explícito `requirePermission` o infiere automáticamente `<primerSegmentoURL>.ver` (con bypass implícito para `es_super_admin`). Si falla, redirige de forma segura a `/dashboard`.

---

## 3. 🧩 Índice de Componentes Principales, Modales y Hooks

### A. Layout, Estructura Global y Hooks Transversales
* **`<Layout />`** ([`src/components/layout/Layout.jsx`](src/components/layout/Layout.jsx)): Contenedor maestro con `Sidebar` colapsable, `Navbar` superior y `<Outlet />` de trabajo.
* **`<Navbar />`** ([`src/components/layout/Navbar.jsx`](src/components/layout/Navbar.jsx)): Barra superior con breadcrumb dinámico, buscador rápido / paleta de comandos (`Ctrl+K`), accesos favoritos fijables, campana `<NotificacionesBell />`, selector de cambio de sucursal en caliente (`switchBranch`), `<ThemeToggle />` y perfil del usuario.
* **`<Sidebar />`** ([`src/components/layout/Sidebar.jsx`](src/components/layout/Sidebar.jsx)): Menú lateral multinivel construido dinámicamente desde el árbol autorizado por `/api/auth/menu`, con soporte de accesos favoritos e interacción táctil.
* **`<ProtectedRoute />`** ([`src/components/layout/ProtectedRoute.jsx`](src/components/layout/ProtectedRoute.jsx)): Guardián declarativo de autenticación y permisos RBAC por ruta.
* **`menuUtils.js`** ([`src/components/layout/menuUtils.js`](src/components/layout/menuUtils.js)): Normalización del árbol de navegación (`buildNavData`) y resolución de migas de pan (`resolveBreadcrumb`).
* **`<ThemeToggle />`** ([`src/components/ThemeToggle.jsx`](src/components/ThemeToggle.jsx)) + **`useTheme.js`** ([`src/hooks/useTheme.js`](src/hooks/useTheme.js)): Alternancia reactiva entre tema claro y oscuro con persistencia en `localStorage`.
* **`usePermission.js`** ([`src/hooks/usePermission.js`](src/hooks/usePermission.js)): Memoriza `Set` de `user.permisos` y `user.configuraciones`, exponiendo `hasPermission(code)` y `hasConfig(code)` en complejidad $O(1)$.
* **`useRefresh.js`** ([`src/hooks/useRefresh.js`](src/hooks/useRefresh.js)): Hook estándar de recarga para listados (`isRefreshing`, `isLoading`, `handleRefresh`) que bloquea ejecuciones concurrentes y garantiza una duración mínima visible de `350ms`.

### B. Sistema de Componentes UI Reutilizables (`src/components/ui/`)
* **`<DataTable />`** ([`src/components/ui/DataTable.jsx`](src/components/ui/DataTable.jsx)): Tabla empresarial sobre `@tanstack/react-table` con ordenamiento, filtrado global, estados de carga y paginación.
* **`<Modal />`** ([`src/components/ui/Modal.jsx`](src/components/ui/Modal.jsx)): Contenedor polimórfico que soporta variantes `modal` (diálogo centrado), `drawer` (panel lateral) e `inline` (delegado a `<ActionSection />`).
* **`<ActionSection />`** ([`src/components/ui/ActionSection.jsx`](src/components/ui/ActionSection.jsx)): Patrón de edición in-place que sustituye contextualmente el listado por el formulario con cabecera de retorno (`Esc`) y barra inferior fija; documentado en [`docs/MODAL_ACTION_SECTION_GUIDE.md`](docs/MODAL_ACTION_SECTION_GUIDE.md).
* **`<Can />`** ([`src/components/ui/Can.jsx`](src/components/ui/Can.jsx)): Wrapper condicional para mostrar u ocultar botones/secciones según permisos RBAC.
* **`<ErrorBoundary />` / `<RouteErrorBoundary />`** ([`src/components/ui/ErrorBoundary.jsx`](src/components/ui/ErrorBoundary.jsx)): Aislamiento y recuperación amigable ante fallos de renderizado o navegación.
* **`<ToastContainer />`** ([`src/components/ui/ToastContainer.jsx`](src/components/ui/ToastContainer.jsx)): Renderizador flotante conectado a `useNotificationStore`.
* **Controles y primitivos adicionales:** `PageHeader.jsx`, `Button.jsx`, `ActionButtons.jsx` (`ActionCell`, `ExportExcelButton`, `RefreshButton`, `ViewRowButton`, `PrintRowButton`, `DuplicateRowButton`, etc.), `FloatingMenu.jsx` (menú flotante en Portal con flip vertical automático), `RowActionMenu.jsx`, `DateRangeFilter.jsx`, `dateRangeUtils.js` (`toDateStr`, `getTodayStr` en hora local), `SearchableSelect.jsx`, `KpiSummary.jsx`, `ListSkeleton.jsx` y `ModalConfirmacion.jsx`.

### C. Componentes de Autenticación (`src/modules/auth/components/`)
* **`<AuthBackground />`**: Lienzo HTML5 Canvas 2D de alto rendimiento con partículas energéticas, trazos de circuito en perspectiva, respuesta al cursor, adaptación cromática a `useTheme` y pausa automática en pestañas inactivas (`0% CPU`).

### D. Componentes del Punto de Venta y Gestión de Ventas (`vender` y `gestionVentas`)
* **Armado de Venta (`src/modules/vender/components/`):** `<ProductosList />`, `<CarritoList />`, `<AgregarProductoModal />`, `<ClienteSection />`, `<BuscarClienteModal />`, `<TipoDocumentoSelector />` y `<VentaFooter />`.
* **Liquidación y Cobro (`src/modules/vender/components/`):** `<ResumenProductosTabla />`, `<MetodosPagoCarrusel />`, `<DetallePagosList />`, `<InfoComplementaria />`, `<CobroModal />` y `<ConfigurarCreditoModal />`.
* **Modales de Consulta (`src/modules/gestionVentas/components/`):** `<VentaDetalleModal />` (usado también en `<Facturacion />`) y `<DetallePreventaModal />`.
* **Facturación Electrónica SUNAT / OSE (`src/modules/facturacion/components/`):** `<ModalTransmitiendoSunat />` (progreso y resultados de transmisión/envío masivo) y `<ModalComunicarBaja />` (comunicación de baja con motivo obligatorio).
* **Hooks y Utilidades POS:** `useClienteSmartSearch.js` (`modules/vender/hooks/`) para búsqueda local/SUNAT de clientes, `clienteHelper.js` (`modules/vender/utils/`) para normalización de clientes en POS y `useBarcodeScanner.js` (`modules/gestionVentas/hooks/`) para captura por pistola lectora de códigos de barras.

### E. Componentes de Catálogo, Inventario, Almacén y Directorios
* **Catálogo y Directorios:** `<ProductoModal />` y `<ProductoCargaMasivaModal />` junto a [`productosCargaMasivaExcel.js`](src/modules/productos/utils/productosCargaMasivaExcel.js) (`modules/productos/`), `<ComboModal />` (`modules/combos/components/`), `<ClienteModal />` (`modules/clientes/components/`) y `<ProveedorModal />` (`modules/proveedores/components/`).
* **Control de Stock (`src/modules/stock/components/`):** `<StockKardexModal />` (consulta histórica de entradas/salidas), `<StockCargaMasivaModal />` (inventario inicial en lote) y `<StockReinicioModal />` (puesta a cero auditada).
* **Movimientos de Almacén (`src/modules/movimientosAlmacen/`):** `<MovimientoIngresoModal />`, `<MovimientoSalidaModal />`, `<MovimientoTransferenciaModal />`, `<RecepcionTransitoModal />`, `<AuditoriaMovimientoModal />`, `<CreditFormModal />` y el generador de impresión [`movimientoPrint.js`](src/modules/movimientosAlmacen/utils/movimientoPrint.js).
* **Notificaciones (`src/modules/notificaciones/components/`):** `<NotificacionesBell />` (campana en `Navbar` con contador de no leídas y marcado individual/masivo).

### F. Modales y Hooks de Operación de Caja (`src/modules/caja/`)
* **`useCajaTurno.js`** (`src/modules/caja/hooks/`): Hook de estado y operaciones de turno activo, movimientos y arqueos.
* **`<AperturaTurnoModal />`**: Selección de caja configurada, verificación de series activas y registro de `monto_apertura`.
* **`<MovimientoModal />`**: Registro de ingresos y egresos manuales de efectivo con conteo por denominaciones y validación de saldo.
* **`<CierreTurnoModal />`**: Arqueo físico de billetes/monedas, declaración por método de pago y conciliación de cierre (`VAL-DUR-02`).
* **`<DetalleTurnoModal />`**: Consulta analítica del turno, desglose por medio de pago y resumen fiscal de cierre.

### G. Modales de Administración Enterprise (`src/modules/manager/components/`)
* **Organización y Sedes:** `<EmpresaModal />` (con autocompletado RUC), `<EmpresaModulosModal />`, `<EmpresaConfiguracionesModal />`, `<SucursalModal />`, `<AlmacenModal />`, `<CajaModal />`, `<CajaChicaManagerModal />`, `<CategoriaCajaChicaModal />` y `<BancoModal />` (`R203`–`R205`).
* **Seguridad y Accesos:** `<UsuarioModal />`, `<UsuarioAccesosModal />`, `<RolModal />`, `<RolPermisosModal />`, `<ModuloModal />` y `<ModuloPermisosModal />`.
* **Comunicaciones WhatsApp:** `<ComunicacionConfigModal />` y `<EnviarPruebaWhatsappModal />`.

### H. Modales de Cuentas por Cobrar, Cuentas por Pagar, Caja Chica, Compras y Guías
* **Cuentas por Cobrar (`src/modules/cuentasPorCobrar/components/`):** `<DetalleCuentaCobrarModal />` (cronograma, auditoría y extorno), `<CobrarCuotaModal />` (cobro total o abono parcial con destino de fondos), `<CobroMasivoModal />` (liquidación en lote por cliente) y `<ReprogramarCuotasModal />`.
* **Cuentas por Pagar (`src/modules/cuentasPorPagar/components/`):** `<DetalleCuentaPagarModal />` (cronograma, auditoría y extorno), `<PagarCuotaModal />` (pago total o abono parcial con origen de fondos), `<PagoMasivoModal />` (liquidación en lote por proveedor) y `<ReprogramarCuotasModal />`.
* **Caja Chica (`src/modules/cajaChica/`):** `<CajaChicaActionModals />`, `<EgresoModal />` (XML UBL 2.1, categorías, proveedor/RUC, adjuntos), `<IngresoModal />` (reposición POS/Banco), `<ValesModal />`, `<RendirValeModal />`, `<CierreSesionModal />` (arqueo por denominaciones y modo Cierre a Ciegas), hook `useCajaChica.js` (`hooks/`) y [`rendicionPrint.js`](src/modules/cajaChica/utils/rendicionPrint.js).
* **Compras Enterprise y Suite SIRE (`src/modules/compras/`):**
  - **Compras:** `<CompraFormModal />` (registro/edición, XML UBL 2.1, lectura automática PDF con Gemini AI, detracción SPOT), `<ProcesarCompraModal />` (procesamiento financiero `PENDIENTE` → `ACEPTADO`), `<DetalleCompraModal />`, `<AuditoriaCompraModal />`, `<RecepcionCompraModal />`, `<NotaCreditoCompraModal />`, `<VincularMovimientoModal />`, `<AnularCompraModal />` y `<ProveedorSearchInput />`.
  - **Conciliación SIRE RCE (`R224`–`R229`):** `<SirePanel />`, `<SireFilters />`, `<SireStatsCards />`, `<SireTable />`, `<SireModals />`, `<SireSyncModal />` y `<SireImportModal />`.
  - **Hooks y Utilidades:** `useComprasSire.js`, `useProveedorSmartSearch.js`, [`productMatcher.js`](src/modules/compras/utils/productMatcher.js), [`sireHelpers.js`](src/modules/compras/utils/sireHelpers.js) y [`xmlUblParser.js`](src/modules/compras/utils/xmlUblParser.js).
* **Guías de Remisión Electrónica (`src/modules/guias/`):** `<EmitirGuiaModal />`, `<DetalleGuiaModal />`, `<AnularGuiaModal />` y el generador PDF [`guiaPdfPrint.js`](src/modules/guias/utils/guiaPdfPrint.js).

---

## 4. ⚡ Gestión del Estado Global (Zustand)

El proyecto emplea **Zustand 4** para gestionar el estado reactivo sin sobrecarga de proveedores anidados:

| Store | Ubicación | Persistencia | Propósito y Contenido del Estado |
| :--- | :--- | :--- | :--- |
| **`useAuthStore`** | [`src/store/useAuthStore.js`](src/store/useAuthStore.js) | `localStorage` (`auth-storage`) | Sesión activa (`user`, `token`, `isAuthenticated`, `menu`). Acciones asíncronas: `login`, `switchBranch` (regenera JWT y permisos de la nueva sede), `fetchMenu` y `logout` (`POST /auth/logout`). |
| **`useFactoresStore`** | [`src/store/useFactoresStore.js`](src/store/useFactoresStore.js) | `localStorage` (`erp-factores-storage`) | Sincroniza `tipo_factores` (`PRECIO`: `100`, `VOLUMEN`: `1000000`) y expone conversores (`toPrecioInt`, `toPrecioVisual`, `toVolumenInt`, `toVolumenVisual`). |
| **`usePrintCacheStore`** | [`src/store/usePrintCacheStore.js`](src/store/usePrintCacheStore.js) | En memoria | Caché de contexto emisor (`empresaInfo`, `sucursalInfo`, `turnoInfo`), logos por RUC (`public/logos_empresas/` + fallback remoto `VITE_FACT_BASE_URL`) y clientes frecuentes para impresión rápida (Ticket/A4). |
| **`useNotificationStore`** | [`src/store/useNotificationStore.js`](src/store/useNotificationStore.js) | En memoria | Cola reactiva de notificaciones toast (`notifications`) con temporizadores de auto-cierre. |
| **`useVentaActivaStore`** | [`src/modules/vender/store/useVentaActivaStore.js`](src/modules/vender/store/useVentaActivaStore.js) | En memoria | Estado del carrito POS activo, cliente seleccionado, preventa cargada, descuentos y totales en curso. |
| **`useProductosStore`** | [`src/store/useProductosStore.js`](src/store/useProductosStore.js) | En memoria | Colección local de productos y filtros utilizada por las vistas `<Dashboard />` y `<Reportes />`. |
| **`useClientesStore`** | [`src/store/useClientesStore.js`](src/store/useClientesStore.js) | En memoria | Colección local de clientes utilizada por `<Dashboard />` y `<Reportes />`. |
| **`useVentasStore`** | [`src/store/useVentasStore.js`](src/store/useVentasStore.js) | En memoria | Colección local de ventas y agregaciones diarias (`getTotalesPorDia`) usada en `<Dashboard />` y `<Reportes />`. |
| **`useUsuariosStore`** | [`src/store/useUsuariosStore.js`](src/store/useUsuariosStore.js) | En memoria | Store auxiliar de usuarios en memoria. |

---

## 5. 🔌 Servicios, Clientes API y Variables de Entorno

### 5.1 Cliente Base HTTP (`src/utils/api.js`)
Instancia centralizada de Axios en [`src/utils/api.js`](src/utils/api.js):
- **`baseURL`:** `import.meta.env.VITE_API_URL || 'http://localhost:5000/api'`
- **Interceptor Request:** Lee `useAuthStore.getState().token` e inyecta `Authorization: Bearer <token>`.
- **Interceptor Response:** Ante cualquier respuesta `401 Unauthorized`, invoca `useAuthStore.getState().logout()` limpiando la sesión persistida.

### 5.2 Mapa Completo de Controladores Frontend y Endpoints Consumidos

| Controlador / Servicio | Archivo | Endpoints Reales Consumidos (relativos a `VITE_API_URL`) |
| :--- | :--- | :--- |
| **`useAuthStore`** | [`src/store/useAuthStore.js`](src/store/useAuthStore.js) | `POST /auth/login`<br>`POST /auth/switch-branch`<br>`GET /auth/menu`<br>`POST /auth/logout` |
| **`usePrintCacheStore`** | [`src/store/usePrintCacheStore.js`](src/store/usePrintCacheStore.js) | `GET /empresas/:empresaId`, `GET /sucursales/:branchId`, `GET /cajas/turnos/activo` |
| **`empresaController`** | [`src/modules/manager/controllers/empresa.js`](src/modules/manager/controllers/empresa.js) | `GET /empresas`, `GET /empresas/:id`, `POST /empresas`, `PUT /empresas/:id`, `DELETE /empresas/:id`<br>`GET /empresas/:id/modulos`, `POST /empresas/:id/modulos`<br>`GET /empresas/:id/configuraciones`, `POST /empresas/:id/configuraciones` |
| **`sucursalController`** | [`src/modules/manager/controllers/sucursal.js`](src/modules/manager/controllers/sucursal.js) | `GET /sucursales`, `GET /sucursales/:id`, `POST /sucursales`, `PUT /sucursales/:id`, `DELETE /sucursales/:id` |
| **`almacenController`** | [`src/modules/manager/controllers/almacen.js`](src/modules/manager/controllers/almacen.js) | `GET /almacenes`, `GET /almacenes/:id`, `POST /almacenes`, `PUT /almacenes/:id`, `DELETE /almacenes/:id` |
| **`bancoController`** | [`src/modules/manager/controllers/banco.js`](src/modules/manager/controllers/banco.js) | `GET /bancos`, `GET /bancos/:id`, `POST /bancos`, `PUT /bancos/:id`, `DELETE /bancos/:id` |
| **`cajaController`** *(Admin)* | [`src/modules/manager/controllers/caja.js`](src/modules/manager/controllers/caja.js) | `GET /cajas`, `GET /cajas/:id`, `POST /cajas`, `PUT /cajas/:id`, `DELETE /cajas/:id`, `PATCH /cajas/grupo/estado`, `GET /cajas/validar-serie`, `GET /cajas/validar-identificador`<br>`GET /tipos-comprobante`, `GET /usuarios` |
| **`usuarioController`** | [`src/modules/manager/controllers/usuario.js`](src/modules/manager/controllers/usuario.js) | `GET /usuarios`, `GET /usuarios/:id`, `POST /usuarios`, `PUT /usuarios/:id`, `DELETE /usuarios/:id`<br>`GET /usuarios/:id/accesos`, `POST /usuarios/:id/accesos`, `PUT /usuarios/:id/accesos/:accesoId`, `DELETE /usuarios/:id/accesos/:accesoId` |
| **`rolController`** | [`src/modules/manager/controllers/rol.js`](src/modules/manager/controllers/rol.js) | `GET /roles`, `GET /roles/:id`, `POST /roles`, `PUT /roles/:id`, `DELETE /roles/:id`<br>`GET /roles/:id/permisos`, `POST /roles/:id/permisos` |
| **`moduloController`** | [`src/modules/manager/controllers/modulo.js`](src/modules/manager/controllers/modulo.js) | `GET /modulos`, `GET /modulos/:id`, `POST /modulos`, `PUT /modulos/:id`, `DELETE /modulos/:id` |
| **`permisoController`** | [`src/modules/manager/controllers/permiso.js`](src/modules/manager/controllers/permiso.js) | `GET /permisos`, `POST /permisos/sync-especiales`, `POST /permisos`, `PUT /permisos/:id`, `DELETE /permisos/:id` |
| **`configuracionController`** | [`src/modules/manager/controllers/configuracion.js`](src/modules/manager/controllers/configuracion.js) | `GET /configuraciones`, `POST /configuraciones`, `PUT /configuraciones/:id`, `DELETE /configuraciones/:id` |
| **`comunicacionesController`** | [`src/modules/manager/controllers/comunicaciones.js`](src/modules/manager/controllers/comunicaciones.js) | `GET /notificaciones/configuracion-whatsapp`, `POST /notificaciones/configuracion-whatsapp`, `PUT /notificaciones/configuracion-whatsapp/:id`, `DELETE /notificaciones/configuracion-whatsapp/:id`<br>`GET /notificaciones/envios`, `GET /notificaciones/envios/resumen`, `POST /notificaciones/envios/procesar-cola`, `POST /notificaciones/envios/sincronizar-pendientes`, `POST /notificaciones/envios/:id/reintentar`, `POST /notificaciones/envios/:id/cancelar`, `POST /notificaciones/envios/:id/sincronizar-estado`, `POST /notificaciones/whatsapp/enviar-texto` |
| **`cajaController`** *(Operativa)* | [`src/modules/caja/controllers/caja.js`](src/modules/caja/controllers/caja.js) | `GET /cajas/turnos`, `GET /cajas/turnos/activo`, `GET /cajas/turnos/abiertos`, `GET /cajas/turnos/:id`, `GET /cajas/turnos/:turnoId/auditoria`<br>`POST /cajas/turnos/apertura`, `POST /cajas/turnos/:id/cierre`<br>`GET /cajas/configuradas`, `GET /cajas`, `GET /tipos-metodo-pago`<br>`GET /cajas/turnos/:turnoId/movimientos`, `POST /cajas/turnos/:turnoId/movimientos`, `POST /cajas/movimientos/:movimientoId/anular`<br>`GET /cajas/turnos/:turnoId/arqueos`, `GET /cajas/movimientos/:movimientoId/arqueo` |
| **`productoController`** | [`src/modules/productos/controllers/producto.js`](src/modules/productos/controllers/producto.js) | `GET /productos`, `GET /productos/:id`, `POST /productos`, `PUT /productos/:id`, `DELETE /productos/:id`<br>`GET /productos/:id/kardex`, `GET /productos/precios`<br>`GET /productos/carga-masiva/catalogos`, `POST /productos/carga-masiva/validar`, `POST /productos/carga-masiva` |
| **`combosController`** | [`src/modules/combos/controller/combos.js`](src/modules/combos/controller/combos.js) | `GET /combos`, `GET /combos/:id`, `POST /combos`, `PUT /combos/:id`, `PATCH /combos/:id`, `DELETE /combos/:id`<br>`GET /productos` *(búsqueda de componentes activos)* |
| **`stockController`** | [`src/modules/stock/controllers/stock.js`](src/modules/stock/controllers/stock.js) | `GET /stock`, `GET /stock/kardex`<br>`POST /stock/ajuste`, `POST /stock/reiniciar-masivo`, `POST /stock/carga-masiva` |
| **`movalmacenController`** | [`src/modules/movimientosAlmacen/controllers/movalmacen.js`](src/modules/movimientosAlmacen/controllers/movalmacen.js) | `GET /movalmacen`, `GET /movalmacen/catalogos`, `GET /movalmacen/:id`, `GET /movalmacen/:id/auditoria`<br>`POST /movalmacen`, `POST /movalmacen/desde-compra/:compraId`, `PATCH /movalmacen/:id`, `DELETE /movalmacen/:id`<br>`POST /movalmacen/:id/detalles`, `PUT /movalmacen/:id/detalles/bulk`, `DELETE /movalmacen/:id/detalles/:detId`<br>`POST /movalmacen/:id/procesar`, `POST /movalmacen/:id/despachar`, `POST /movalmacen/:id/recepcionar`, `POST /movalmacen/:id/revertir-transito` |
| **`notificacionesController`** | [`src/modules/notificaciones/controllers/notificaciones.js`](src/modules/notificaciones/controllers/notificaciones.js) | `GET /notificaciones`, `GET /notificaciones/resumen`<br>`POST /notificaciones/:id/marcar-leida`, `POST /notificaciones/marcar-todas-leidas` |
| **`clienteController`** | [`src/modules/clientes/controllers/cliente.js`](src/modules/clientes/controllers/cliente.js) | `GET /clientes`, `GET /clientes/:id`, `POST /clientes`, `PUT /clientes/:id`, `DELETE /clientes/:id` |
| **`proveedorController`** | [`src/modules/proveedores/controllers/proveedor.js`](src/modules/proveedores/controllers/proveedor.js) | `GET /proveedores`, `GET /proveedores/:id`, `POST /proveedores`, `PUT /proveedores/:id`, `DELETE /proveedores/:id`, `GET /utils/consulta-documento/ruc/:ruc` |
| **`venderController`** | [`src/modules/vender/controllers/venderController.js`](src/modules/vender/controllers/venderController.js) | `POST /gespreventas`, `PUT /gespreventas/:id`, `POST /vender`<br>`GET /clientes?q=`, `GET /utils/consulta-documento/:docTipo/:numero` |
| **`ventaController`** | [`src/modules/gestionVentas/controllers/ventaController.js`](src/modules/gestionVentas/controllers/ventaController.js) | `GET /listventas` *(fallback `/ventas`)*, `GET /listventas/:id` *(fallback `/ventas/:id`)*<br>`GET /gespreventas`, `GET /gespreventas/:id`, `DELETE /gespreventas/:id`<br>`POST /ventas/:id/anular` |
| **`facturacionController`** | [`src/modules/facturacion/controllers/facturacion.js`](src/modules/facturacion/controllers/facturacion.js) | `GET /facturacion/estado-configuracion-sunat`, `GET /facturacion/resumen-sunat`, `GET /facturacion/:id/dry-run-sunat`<br>`POST /facturacion/:id/transmitir-sunat`, `POST /facturacion/enviar-pendientes-sunat`, `POST /facturacion/:id/comunicar-baja`, `POST /facturacion/:id/consultar-baja` |
| **`cuentasPorCobrarController`** | [`src/modules/cuentasPorCobrar/controllers/cuentasPorCobrarController.js`](src/modules/cuentasPorCobrar/controllers/cuentasPorCobrarController.js) | `GET /cuecobrar`, `GET /cuecobrar/antiguedad`, `GET /cuecobrar/reporte-detallado`, `GET /cuecobrar/bancos`, `GET /cuecobrar/:id`, `GET /cuecobrar/:id/auditoria`<br>`POST /cuecobrar/:id/cuotas/:detalleId/cobrar`, `POST /cuecobrar/cobro-masivo`, `PUT /cuecobrar/:id/reprogramar`, `POST /cuecobrar/:id/cuotas/:detalleId/extornar` |
| **`cuentasPorPagarController`** | [`src/modules/cuentasPorPagar/controllers/cuentasPorPagarController.js`](src/modules/cuentasPorPagar/controllers/cuentasPorPagarController.js) | `GET /cuepagar`, `GET /cuepagar/antiguedad`, `GET /cuepagar/reporte-detallado`, `GET /cuepagar/bancos`, `GET /cuepagar/:id`, `GET /cuepagar/:id/auditoria`<br>`POST /cuepagar/:id/cuotas/:detalleId/pagar`, `POST /cuepagar/pago-masivo`, `PUT /cuepagar/:id/reprogramar`, `POST /cuepagar/:id/cuotas/:detalleId/extornar` |
| **`cajaChicaController`** | [`src/modules/cajaChica/controllers/cajaChicaController.js`](src/modules/cajaChica/controllers/cajaChicaController.js) | `GET/POST/PUT/DELETE /caja-chica/categorias`<br>`GET /caja-chica`, `POST /caja-chica`, `PUT /caja-chica/:id`<br>`POST /caja-chica/:id/sesiones/aperturar`, `GET /caja-chica/sesiones`, `GET /caja-chica/sesiones/:sesionId`, `GET /caja-chica/sesiones/:sesionId/rendicion`, `POST /caja-chica/sesiones/:sesionId/cerrar`<br>`GET /caja-chica/vales`, `POST /caja-chica/sesiones/:sesionId/vales`, `POST /caja-chica/vales/:valeId/rendir`, `POST /caja-chica/vales/:valeId/anular`<br>`GET /caja-chica/movimientos`, `POST /caja-chica/sesiones/:sesionId/egresos`, `POST /caja-chica/sesiones/:sesionId/ingresos`, `PATCH /caja-chica/movimientos/:movimientoId/revision`, `POST /caja-chica/movimientos/:movimientoId/enviar-a-compras`, `POST /caja-chica/movimientos/:movimientoId/anular`<br>`GET /caja-chica/reportes/resumen`, `GET /caja-chica/reportes/detallado`, `GET /caja-chica/auditoria`, `GET /cuepagar/bancos`, `GET /utils/consulta-documento/ruc/:ruc` |
| **`comprasController`** | [`src/modules/compras/controllers/comprasController.js`](src/modules/compras/controllers/comprasController.js) | `GET /compras`, `GET /compras/catalogos`, `GET /compras/homologacion/:proveedorId`, `GET /compras/:id`, `POST /compras`, `POST /compras/parsear-pdf`, `PUT /compras/:id`, `POST /compras/:id/procesar`, `POST /compras/:id/anular`, `POST /compras/:id/nota-credito`, `POST /compras/:id/recepcionar`, `POST /compras/:id/vincular-movimiento`, `GET /compras/sire`, `POST /compras/sire/importar`, `POST /compras/sire/:sireId/conciliar`, `GET /compras/auditoria`, `GET /compras/:id/auditoria` |
| **`sireController`** | [`src/modules/compras/controllers/sireController.js`](src/modules/compras/controllers/sireController.js) | `GET /compras-sire`, `POST /compras-sire/sunat-descargar`, `GET /compras-sire/sync-jobs/:jobId`, `POST /compras-sire/importar`, `POST /compras-sire/descargar-archivos`, `GET /compras-sire/:id/archivo` |
| **`guiasController`** | [`src/modules/guias/controllers/guiasController.js`](src/modules/guias/controllers/guiasController.js) | `GET /guias`, `GET /guias/catalogos`, `GET /guias/ubigeo`, `GET /guias/venta/:ventaId`, `GET /guias/:id`, `POST /guias`, `PUT /guias/:id/estado`, `POST /guias/:id/anular`, `GET /guias/auditoria`, `GET /guias/:id/auditoria`, `POST /guias/conductores`, `POST /guias/vehiculos`, `POST /guias/transportistas`, `GET /utils/consulta-documento/:tipo/:numero` |
| **Utilidades (`Ubigeo` y RUC/DNI)** | `SucursalModal.jsx`, `EmpresaModal.jsx`, `ProveedorModal.jsx`, `ClienteModal.jsx`, `venderController.js`, `cajaChicaController.js`, `guiasController.js` | `GET /utils/ubigeo`, `GET /utils/consulta-documento/:tipo/:numero` |
| **`tablasFijasService`** | [`src/utils/tablasFijas.js`](src/utils/tablasFijas.js) | 18 catálogos maestros: `/tipos-comprobante`, `/tipos-documento`, `/tipos-afectacion-igv`, `/tipos-unidades-medida`, `/tipos-moneda`, `/tipos-metodo-pago`, `/tipos-pago`, `/tipos-operacion`, `/tipos-tributos`, `/tipos-existencia`, `/tipos-impuesto`, `/tipos-factores`, `/tipos-stock`, `/tipos-motivo-traslado`, `/tipos-detraccion`, `/tipos-cambio`, `/categorias`, `/subcategorias` |
| **Microservicio Email** | [`server/emailServer.js`](server/emailServer.js) | `POST /api/email/send`, `GET /api/health` *(Express independiente en puerto `3001`)* |

*Nota:* `<Facturacion />` combina [`facturacionController`](src/modules/facturacion/controllers/facturacion.js) para las operaciones SUNAT/OSE con [`ventaController`](src/modules/gestionVentas/controllers/ventaController.js) para el listado y detalle de comprobantes.

### 5.3 Variables de Entorno y Puertos de Ejecución

| Variable | Ámbito | Valor por Defecto | Descripción |
| :--- | :---: | :--- | :--- |
| `VITE_API_URL` | Frontend (Vite) | `http://localhost:5000/api` | URL base del backend Fastify (`BACK`). |
| `VITE_FACT_BASE_URL` | Frontend (Vite) | `https://sunatmfp.mifacturaperu.com` | URL base de facturación para carga remota fallback de logos de empresas por RUC (`usePrintCacheStore.js`). |
| *(Puerto Vite Dev)* | `vite.config.js` | `5175` | Puerto local del servidor de desarrollo React (`http://localhost:5175`). |
| `PORT` | `server/emailServer.js` | `3001` | Puerto del servidor auxiliar Express de envío de correos. |
| `EMAIL_HOST` | `server/emailServer.js` | `smtp.gmail.com` | Host SMTP para Nodemailer. |
| `EMAIL_PORT` | `server/emailServer.js` | `587` | Puerto SMTP. |
| `EMAIL_USER` / `EMAIL_PASS` | `server/emailServer.js` | — | Credenciales de autenticación SMTP. |
| `EMAIL_FROM` | `server/emailServer.js` | `"Sistema Market" <EMAIL_USER>` | Remitente por defecto en correos enviados. |

---

## 6. 🔄 Estado de Paridad Frontend vs Backend (`BACK`)

Contraste actual entre las capacidades ya desplegadas en el backend (`BACK`) y su cobertura en la interfaz de usuario (`FRONT`):

| Dominio / Capacidad en `BACK` | Estado en `FRONT` | Detalle Técnico |
| :--- | :---: | :--- |
| **Auth, Manager, Productos (Carga Masiva), Combos, Clientes, Proveedores, POS (`Vender`/`Pagar`), Ventas, Preventas, Vales, Caja Chica (`/api/caja-chica`), Cuentas por Cobrar (`/api/cuecobrar`) y Cuentas por Pagar (`/api/cuepagar`)** | ✅ **Operativo** | Conectados end-to-end contra la API REST de `BACK` con RBAC, idempotencia y aislamiento multi-sede (incluye tarifas escalonadas `R208`, matriz de flags `R206`–`R209` y flags de empresa `R222`, `R234`). |
| **Cajas POS y Turnos (`/api/cajas`)** | ✅ **Operativo** | Conectado end-to-end con idempotencia obligatoria (`R211`), anulación lógica de movimientos (`R212`), Cierre a Ciegas en backend (`R213`), auditoría (`R215`), apertura/cajas abiertas (`R217`–`R218`), asignación multi-usuario (`R232`) e identificador único (`R233`). |
| **Bancos y Cuentas Bancarias (`/api/bancos`)** | ✅ **Operativo** | Vista `/bancos` (`<Bancos />`, `<BancoModal />`) y `bancoController` con aislamiento `branch_id`, validación CCI de 20 dígitos, detracción solo `PEN` e inactivación lógica (`R203`–`R205`). |
| **Facturación Electrónica SUNAT / OSE (`/api/facturacion`)** | ✅ **Operativo** | Conectado end-to-end vía `facturacionController`, `<Facturacion />`, `<ModalTransmitiendoSunat />` y `<ModalComunicarBaja />` (configuración, resumen, dry-run, transmisión, envío masivo y bajas; con permisos granulares `R221`). |
| **Compras Enterprise y SIRE RCE (`/api/compras`, `/api/compras-sire`)** | ✅ **Operativo** | Módulo completo en `src/modules/compras/` con rutas `/compras` y `/listcompras`, XML UBL 2.1, lectura PDF Gemini AI, procesamiento financiero (`PENDIENTE` → `ACEPTADO`), detracción SPOT, recepción, NC (07), flujo inverso y suite SIRE RCE (`SirePanel`, sync asíncrono SUNAT, `.txt` y descarga PDF/XML, `R224`–`R229`). |
| **Guías de Remisión Electrónica (`/api/guias`)** | ✅ **Operativo** | Módulo completo en `src/modules/guias/` con rutas `/guias` y `/guias-remision`, transporte privado/público, ubigeos, estado SUNAT, PDF y anulación. |
| **Transferencias en Tránsito (`/api/movalmacen/:id/despachar`, `recepcionar`, `revertir-transito`)** | ✅ **Operativo** | Conectado end-to-end en `movalmacenController`, `<MovimientoTransferenciaModal />` y `<RecepcionTransitoModal />`. |
| **Monitor y Configuración WhatsApp Evolution API (`/api/notificaciones/envios/*`, `/configuracion-whatsapp`)** | ✅ **Operativo** | Implementado en `/comunicaciones` vía `<Comunicaciones />` y `comunicacionesController`; únicamente `POST /notificaciones/evaluar-inventario` se dispara automáticamente desde el worker de backend. |
| **Kárdex Tributario Valorizado 13.1 (`/api/stock/tributario/*`)** | 🚧 **Pendiente UI** | `FRONT/src/modules/stock` cubre saldos y kárdex físico; falta pestaña/vista para valorización PEPS/Promedio, periodos y exportación PLE 13.1. |
| **Dashboard y Reportes (`/dashboard`, `/reportes`)** | ⚠️ **Datos Locales** | Actualmente leen de stores Zustand en memoria (`useVentasStore`, `useProductosStore`, `useClientesStore`) en lugar de consultar agregaciones del servidor. |

---

## 7. 📚 Referencias Técnicas Complementarias

- 👉 **[ERPEstructuraDB.txt](ERPEstructuraDB.txt)** — Esquema DBML de referencia de tablas, índices y escalas monetarias/volumétricas del ERP.
- 👉 **[ReglasERP.txt](ReglasERP.txt)** — Catálogo completo de reglas de negocio y arquitectura (`R01`–`R234`).
- 👉 **[DOCUMENTACION_SEGURIDAD.md](DOCUMENTACION_SEGURIDAD.md)** — Especificación de seguridad, RBAC y rutas protegidas.
- 👉 **[ESTADO_DEL_PROYECTO.md](ESTADO_DEL_PROYECTO.md)** — Registro de estado y avance de módulos del ERP.
- 👉 **[backend_index.md](../BACK/backend_index.md)** — Índice y mapa técnico de endpoints, workers y servicios del backend (`BACK`).
