# 🌐 Mapa de Arquitectura Frontend - Sistema Market Admin (pERP-2027)

> **Documento de Arquitectura y Referencia Técnica**  
> **Proyecto:** Sistema Market Admin / pERP Frontend  
> **Stack Principal:** React 18, Vite 5, Tailwind CSS 3, React Router v6, Zustand 4, Axios, TanStack React Table v8, Lucide React / Heroicons.

---

## 1. 📁 Estructura del Árbol de Directorios y Propósito

```
FRONT/
├── AGENTS.md                     # Instrucciones y convenciones para agentes
├── docs/                         # Guías técnicas de UI y patrones
│   └── MODAL_ACTION_SECTION_GUIDE.md
├── public/                       # Activos estáticos públicos (logos, favicons e íconos)
│   ├── images/                   # Logotipos de la aplicación, marcas y medios de pago
│   └── icon.ico                  # Favicon del sistema
├── server/                       # Microservicio Node.js auxiliar para envíos de correo
│   └── emailServer.js            # Servidor Express + Nodemailer (puerto 3001)
├── src/                          # Código fuente principal de la aplicación React
│   ├── components/               # Componentes reutilizables de UI y layout general
│   │   ├── layout/               # Componentes estructurales (Layout, Navbar, Sidebar, ProtectedRoute, menuUtils)
│   │   ├── ThemeToggle.jsx       # Selector de tema claro/oscuro
│   │   └── ui/                   # Componentes atómicos (DataTable, Modal, ActionSection, RowActionMenu, Can, Button, PageHeader, etc.)
│   ├── hooks/                    # Hooks personalizados (usePermission.js, useTheme.js)
│   ├── modules/                  # Arquitectura modular por dominios de negocio
│   │   ├── auth/                 # Autenticación y Login
│   │   ├── caja/                 # Operación de turnos, movimientos y arqueos de caja
│   │   ├── clientes/             # Gestión de Clientes / Directorio comercial
│   │   ├── combos/               # Gestión de Combos promocionales
│   │   ├── compras/              # Módulo de Compras y Abastecimiento
│   │   ├── dashboard/            # Panel de métricas, KPIs y estadísticas
│   │   ├── facturacion/          # Emisión y gestión de facturación electrónica
│   │   ├── gestionVentas/        # Listado de ventas, vales y preventas
│   │   ├── manager/              # Administración del Sistema (Multi-tenant, roles, permisos, sedes)
│   │   ├── movimientosAlmacen/   # Gestión de ingresos/salidas de almacén, compras y auditoría
│   │   ├── notificaciones/       # Campana y centro de notificaciones in-app
│   │   ├── productos/            # Gestión de Catálogo, presentaciones, precios masivos y consultador
│   │   ├── proveedores/          # Directorio de Proveedores
│   │   ├── reportes/             # Reportes analíticos y gráficos
│   │   ├── stock/                # Control de Stock y Kárdex
│   │   └── vender/               # Punto de Venta (POS) y pantalla de cobro
│   ├── router/                   # Configuración del enrutador central (React Router DOM)
│   ├── store/                    # Manejo de estado global con Zustand
│   ├── utils/                    # Clientes HTTP, helpers, impresión de tickets y catálogos fijos
│   ├── App.jsx                   # Componente raíz con proveedores de contexto/tema
│   ├── index.css                 # Estilos globales y directivas Tailwind CSS
│   └── main.jsx                  # Punto de entrada de Vite (ReactDOM.createRoot)
├── tests/                        # Suite de pruebas automatizadas
│   ├── setup.js                  # Configuración de Vitest y Testing Library
│   └── unit/                     # Pruebas unitarias de componentes (RolPermisosModal.test.jsx)
├── index.html                    # Plantilla HTML principal
├── package.json                  # Dependencias y scripts del proyecto
├── postcss.config.js             # Configuración de PostCSS para Tailwind
├── tailwind.config.js            # Tema, paleta y extensiones de diseño Tailwind
└── vite.config.js                # Configuración del bundler Vite
```

### Propósito Detallado de Cada Carpeta Clave

| Carpeta | Propósito / Responsabilidad |
| :--- | :--- |
| `FRONT/public/` | Archivos estáticos accesibles directamente por el navegador (logos de MiFacturaPerú, íconos de la pestaña). |
| `FRONT/server/` | Servidor independiente en Express para envío de correos transaccionales con Nodemailer (`/api/email/send`). |
| `FRONT/src/components/layout/` | Estructura general de navegación: contenedor base (`Layout`), barra superior (`Navbar`), barra lateral (`Sidebar`) y guardián de rutas (`ProtectedRoute`). |
| `FRONT/src/components/ui/` | Componentes de UI transversales reutilizables: tablas con paginación (`DataTable`), modales (`Modal`), límites de error (`ErrorBoundary`), control de permisos en interfaz (`Can`), y notificaciones toast (`ToastContainer`). |
| `FRONT/src/hooks/` | Hooks de lógica de negocio y UI: `usePermission.js` (validación de permisos RBAC) y `useTheme.js` (modo claro/oscuro). |
| `FRONT/src/modules/` | Organización modular del ERP. Cada módulo contiene sus páginas (`pages/`), controladores (`controllers/`) y componentes locales (`components/`). |
| `FRONT/src/router/` | Definición de rutas declarativas con `createBrowserRouter`, jerarquía de layouts y rutas protegidas. |
| `FRONT/src/store/` | Stores globales con Zustand para autenticación, notificaciones y entidades de negocio. |
| `FRONT/src/utils/` | Cliente Axios (`api.js`), cálculos globales (`Operaciones.js`), catálogos fijos (`tablasFijas.js`), impresión de tickets (`ticketPrint.js`, `ticketVentaPrint.js`), unidades (`unidades.js`), exportación a Excel (`exportExcel.js`) y alertas (`toast.js`). |
| `FRONT/tests/` | Pruebas unitarias y de integración ejecutadas con Vitest y `@testing-library/react`. |

---

## 2. 🗺️ Mapa de Rutas de las Pantallas (Routing)

La navegación del sistema está centralizada en [`FRONT/src/router/index.jsx`](FRONT/src/router/index.jsx) usando `createBrowserRouter` de `react-router-dom`:

| Ruta (Path) | Componente / Página | Nivel de Acceso / Protección | Descripción Funcional |
| :--- | :--- | :--- | :--- |
| `/login` | `<Login />` (`modules/auth`) | Público | Formulario de autenticación de usuario y selección de credenciales. |
| `/` | `Navigate -> /dashboard` | Sesión activa | Redirección por defecto a la vista principal del dashboard. |
| `/dashboard` | `<Dashboard />` (`modules/dashboard`) | Dentro de `<Layout />` | Métricas de ventas, accesos directos y gráficos estadísticos. |
| `/vender` | `<Vender />` (`modules/vender`) | Dentro de `<Layout />` | Punto de venta (POS) para armado de pedidos y pre-ventas. |
| `/vender/pagar`, `/pagar` | `<Pagar />` (`modules/vender`) | Dentro de `<Layout />` | Pantalla de cobro, medios de pago y emisión de comprobante. |
| `/productos` | `<Productos />` (`modules/productos`) | Dentro de `<Layout />` | Catálogo de productos, filtros por categoría, búsqueda y CRUD básico. |
| `/precios` | `<PreciosMasivos />` (`modules/productos`) | `<ProtectedRoute requirePermission="productos.editar">` | Edición masiva atómica de precios por presentación. |
| `/consulta-precios` | `<ConsultadorPrecios />` (`modules/productos`) | `<ProtectedRoute requirePermission="productos.ver">` | Consultador rápido de precios de productos y presentaciones. |
| `/consultar-precios` | `<ConsultadorPrecios />` (`modules/productos`) | `<ProtectedRoute>` | Alias protegido dinámicamente del consultador de precios. |
| `/combos` | `<Combos />` (`modules/combos`) | Dentro de `<Layout />` | Gestión de paquetes comerciales/combos, stock dinámico, precios y edición de composición. |
| `/stock` | `<Stock />` (`modules/stock`) | `<ProtectedRoute requirePermission="stock.ver">` | Control de stock actual, ajustes manuales, carga masiva y kárdex. |
| `/movalmacen` | `<MovimientosAlmacen />` (`modules/movimientosAlmacen`) | `<ProtectedRoute>` | Gestión de ingresos y salidas de almacén, control de lotes, pagos/crédito, auditoría de stock e impresión. |
| `/clientes` | `<Clientes />` (`modules/clientes`) | `<ProtectedRoute>` | Directorio de clientes con filtros por RUC/Nombre y exportación. |
| `/listventas` | `<Ventas />` (`modules/gestionVentas`) | Dentro de `<Layout />` | Histórico y listado de comprobantes emitidos con DataTable y filtros de fecha. |
| `/facturacion`, `/listfacturacion` | `<Facturacion />` (`modules/facturacion`) | `<ProtectedRoute>` | Gestión y consulta de comprobantes electrónicos. |
| `/vales`, `/listvales` | `<Vales />` (`modules/gestionVentas`) | Dentro de `<Layout />` | Histórico y listado de vales / notas de venta internas con DataTable y filtros de fecha. |
| `/gespreventas` | `<Preventas />` (`modules/gestionVentas`) | Dentro de `<Layout />` | Listado y gestión de órdenes pre-ventas pendientes de liquidación y cobro. |
| `/caja` | `<Caja />` (`modules/caja`) | `<ProtectedRoute>` | Gestión operativa de turnos de caja, fondo de apertura, ventas y arqueo/cierre de turnos. |
| `/reportes` | `<Reportes />` (`modules/reportes`) | Dentro de `<Layout />` | Reportes detallados y gráficos analíticos con Recharts. |
| `/proveedores` | `<Proveedores />` (`modules/proveedores`) | `<ProtectedRoute>` | Directorio de proveedores, clasificación, búsqueda y CRUD con integración a SUNAT. |
| `/usuarios` | `<Usuarios />` (`modules/manager`) | `<ProtectedRoute>` | Gestión de usuarios del sistema y asignación de accesos por sucursal. |
| `/configuracion` | `<Configuracion />` (`modules/manager`) | `<ProtectedRoute>` | Preferencias y configuraciones generales del sistema. |
| `/empresas` | `<Empresas />` (`modules/manager`) | `<ProtectedRoute>` | Administración de empresas multi-tenant y asignación de módulos contratados. |
| `/sucursales` | `<Sucursales />` (`modules/manager`) | `<ProtectedRoute>` | Registro y configuración de sedes / sucursales asociadas a empresas. |
| `/almacenes` | `<Almacenes />` (`modules/manager`) | `<ProtectedRoute>` | Configuración de almacenes físicos asignados a sucursales. |
| `/cajas` | `<Cajas />` (`modules/manager`) | `<ProtectedRoute>` | Configuración administrativa de series y correlativos de facturación. |
| `/modulos` | `<Modulos />` (`modules/manager`) | `<ProtectedRoute>` | Catálogo de módulos y submódulos disponibles en el ERP. |
| `/roles` | `<Roles />` (`modules/manager`) | `<ProtectedRoute>` | Definición de roles y matriz granular de permisos (RBAC). |

> **Mecanismo de Protección:**  
> Las rutas del módulo administrativo `manager` están envueltas en `<ProtectedRoute>`. Este componente verifica que exista sesión activa (`token` y `isAuthenticated`) y valida que la ruta requerida coincida con los permisos y módulos autorizados dinámicamente en el menú del usuario.

---

## 3. 🧩 Índice de Componentes Principales y su Ubicación

### A. Layout y Estructura Global
* **`<Layout />`** ([`FRONT/src/components/layout/Layout.jsx`](FRONT/src/components/layout/Layout.jsx)): Envoltorio principal que estructura el `Sidebar` lateral colapsable, el `Navbar` superior y el área de contenido (`<Outlet />`).
* **`<Navbar />`** ([`FRONT/src/components/layout/Navbar.jsx`](FRONT/src/components/layout/Navbar.jsx)): Barra de navegación superior con breadcrumb dinámico, paleta de comandos (`Ctrl+K`), campana de notificaciones (`<NotificacionesBell />`), selector de sucursales activas, switch de tema claro/oscuro y menú de perfil de usuario.
* **`<Sidebar />`** ([`FRONT/src/components/layout/Sidebar.jsx`](FRONT/src/components/layout/Sidebar.jsx)): Menú lateral dinámico que renderiza las opciones según los permisos devueltos por el backend (`/auth/menu`).
* **`<ProtectedRoute />`** ([`FRONT/src/components/layout/ProtectedRoute.jsx`](FRONT/src/components/layout/ProtectedRoute.jsx)): Componente guardián que bloquea el acceso si no hay token o si el usuario no tiene permisos suficientes.
* **`menuUtils.js`** ([`FRONT/src/components/layout/menuUtils.js`](FRONT/src/components/layout/menuUtils.js)): Utilidades para normalizar el árbol de navegación (`buildNavData`) y resolver breadcrumbs (`resolveBreadcrumb`).
* **`<ThemeToggle />`** ([`FRONT/src/components/ThemeToggle.jsx`](FRONT/src/components/ThemeToggle.jsx)): Botón de alternancia entre tema visual claro y oscuro con persistencia en `localStorage`.

### B. Componentes Reutilizables de UI (`components/ui`)
* **`<DataTable />`** ([`FRONT/src/components/ui/DataTable.jsx`](FRONT/src/components/ui/DataTable.jsx)): Tabla de datos modular potenciada por `@tanstack/react-table` con ordenamiento por columnas, paginación y búsqueda global.
* **`<Modal />`** ([`FRONT/src/components/ui/Modal.jsx`](FRONT/src/components/ui/Modal.jsx)): Componente unificado para ventanas y paneles de edición. Soporta variantes `modal` (diálogo centrado con zoom), `drawer` (panel lateral deslizante) e `inline` (delega en `ActionSection` para renderizado in-place sin perder el layout).
* **`<ActionSection />`** ([`FRONT/src/components/ui/ActionSection.jsx`](FRONT/src/components/ui/ActionSection.jsx)): Encapsula la transición fluida in-place (`variant="inline"`) para formularios y sub-vistas del ERP, reemplazando contextualmente la tabla por el formulario con cabecera de retroceso (`Esc`) y pie de acción sticky.
* **`<Can />`** ([`FRONT/src/components/ui/Can.jsx`](FRONT/src/components/ui/Can.jsx)): Renderizador condicional según permisos de usuario (`hasPermission(permission)`).
* **`<ErrorBoundary />` / `<RouteErrorBoundary />`** ([`FRONT/src/components/ui/ErrorBoundary.jsx`](FRONT/src/components/ui/ErrorBoundary.jsx)): Captura y recuperación ante excepciones imprevistas en el ciclo de vida de React o en las rutas.
* **`<ToastContainer />`** ([`FRONT/src/components/ui/ToastContainer.jsx`](FRONT/src/components/ui/ToastContainer.jsx)): Contenedor flotante de notificaciones informativas, de éxito o error.
* **Otros primitivos UI (`components/ui`):** `ActionButtons.jsx`, `Button.jsx`, `DateRangeFilter.jsx`, `PageHeader.jsx`, `RowActionMenu.jsx` y `SearchableSelect.jsx`.

### C. Modales de Gestión Administrativa (`modules/manager/components`)
* **`<EmpresaModal />`**: Alta y edición de empresas con consulta automática de RUC en SUNAT vía API.
* **`<EmpresaModulosModal />`**: Modal interactivo de asignación de módulos contratados por empresa.
* **`<EmpresaConfiguracionesModal />`**: Gestión de flags y configuraciones específicas por empresa.
* **`<SucursalModal />`**: Formulario de creación y modificación de sucursales/sedes.
* **`<AlmacenModal />`**: Creación y edición de almacenes físicos.
* **`<CajaModal />`**: Mantenimiento de cajas registradoras y vinculación con tipos de comprobantes.
* **`<UsuarioModal />`**: Formulario de usuarios (credenciales, email y estado).
* **`<UsuarioAccesosModal />`**: Asignación granular de permisos, empresa, sucursal y rol por usuario.
* **`<RolModal />`**: Gestión del catálogo de roles del sistema.
* **`<RolPermisosModal />`**: Matriz de permisos por módulo asignables a roles.
* **`<ModuloModal />`**: Catálogo de módulos y rutas del sistema.
* **`<ModuloPermisosModal />`**: Gestión de permisos asociados a un módulo específico.

### D. Modales del Módulo de Caja (`modules/caja/components`)
* **`<AperturaTurnoModal />`**: Identificación de caja física, verificación de series fiscales e inicialización de fondo en efectivo (`monto_apertura`).
* **`<MovimientoModal />`**: Registro transaccional de ingresos o egresos manuales con desglose de denominaciones (`caja_arqueos`) y validación de saldo disponible.
* **`<CierreTurnoModal />`**: Cierre de turno y liquidación con desglose interactivo de billetes/monedas (Opción 1), validación de efectivo físico (VAL-DUR-02 Opción B) y declaración por método de pago.
* **`<DetalleTurnoModal />`**: Visualización del balance del turno por métodos de pago (`caja_turno_pagos`), fondo de apertura y tarjetas analíticas del snapshot de cierre (`caja_turnos_resumen`).

### E. Componentes de Movimientos de Almacén y Notificaciones
* **`<MovimientoIngresoModal />`**, **`<MovimientoSalidaModal />`** y **`<CreditFormModal />`** (`modules/movimientosAlmacen/components`): Registro y procesamiento de ingresos, salidas y condiciones de crédito/cuotas de almacén (apoyado por `utils/movimientoPrint.js`).
* **`<NotificacionesBell />`** ([`FRONT/src/modules/notificaciones/components/NotificacionesBell.jsx`](FRONT/src/modules/notificaciones/components/NotificacionesBell.jsx)): Campana en el `Navbar` con badge de no leídas, listado desplegable y marcado individual/masivo como leídas.

---

## 4. ⚡ Gestión del Estado Global (Zustand)

El proyecto utiliza **Zustand** como solución ligera, rápida y reactiva para el estado global sin necesidad de un `Provider` pesado.

| Store | Ubicación | Persistencia | Propósito y Contenido del Estado |
| :--- | :--- | :--- | :--- |
| **`useAuthStore`** | [`FRONT/src/store/useAuthStore.js`](FRONT/src/store/useAuthStore.js) | `localStorage` (`auth-storage`) | Gestiona la sesión de usuario (`user`, `token`, `isAuthenticated`, `menu`). Provee acciones asíncronas para `login`, cambio de sucursal en caliente (`switchBranch`), obtención del menú dinámico (`fetchMenu`) y `logout`. |
| **`useFactoresStore`** | [`FRONT/src/store/useFactoresStore.js`](FRONT/src/store/useFactoresStore.js) | `localStorage` (`erp-factores-storage`) | Gestiona los factores de conversión de la tabla `tipo_factores` (`PRECIO`: 100, `VOLUMEN`: 1000000). Provee helpers de conversión (`toPrecioInt`, `toPrecioVisual`, `toVolumenInt`, `toVolumenVisual`) para trabajar en céntimos/submúltiplos en todo el sistema. |
| **`useNotificationStore`** | [`FRONT/src/store/useNotificationStore.js`](FRONT/src/store/useNotificationStore.js) | En memoria | Cola de notificaciones emergentes (`notifications`). Gestiona timeouts automáticos para auto-cierre y eliminación manual. |
| **`useProductosStore`** | [`FRONT/src/store/useProductosStore.js`](FRONT/src/store/useProductosStore.js) | En memoria | Almacena y filtra catálogo de productos (`productos`, `busqueda`, `categoriaFiltro`). CRUD local y cálculos derivados. |
| **`useClientesStore`** | [`FRONT/src/store/useClientesStore.js`](FRONT/src/store/useClientesStore.js) | En memoria | Gestión de clientes comerciales (`clientes`, `busqueda`), filtros por documento/razón social y acciones de actualización. |
| **`useVentasStore`** | [`FRONT/src/store/useVentasStore.js`](FRONT/src/store/useVentasStore.js) | En memoria | Histórico de ventas (`ventas`, `estadoFiltro`), sumatorias por fechas (`getTotalesPorDia`) y estados de comprobantes. |
| **`useUsuariosStore`** | [`FRONT/src/store/useUsuariosStore.js`](FRONT/src/store/useUsuariosStore.js) | En memoria | Directorio de usuarios y estados de acceso para vistas rápidas de configuración. |
| **`useVentaActivaStore`** | [`FRONT/src/modules/vender/store/useVentaActivaStore.js`](FRONT/src/modules/vender/store/useVentaActivaStore.js) | En memoria | Estado local del carrito/venta activa en el módulo POS (`vender`). |

---

## 5. 🔌 Servicios y Clientes API (Comunicación con Backend)

### Cliente Base de Axios (`src/utils/api.js`)
La aplicación cuenta con una instancia centralizada de Axios en [`FRONT/src/utils/api.js`](FRONT/src/utils/api.js):
- **Base URL:** `import.meta.env.VITE_API_URL || 'http://localhost:5000/api'`
- **Interceptor de Solicitud (Request):** Inyecta automáticamente el token JWT obtenido del estado reactivo de Zustand:
  ```javascript
  const token = useAuthStore.getState().token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  ```
- **Interceptor de Respuesta (Response):** Monitorea respuestas con código `401 Unauthorized`. Si el token expira o es revocado, ejecuta automáticamente `useAuthStore.getState().logout()`, redirigiendo al login.

### Controladores y Endpoints de API Conectados

Los módulos de gestión (`modules/manager/controllers/`) implementan la arquitectura de controladores para interactuar con la API REST del backend:

| Controlador | Archivo | Endpoints que Consume en el Backend |
| :--- | :--- | :--- |
| **`auth`** (Store) | [`FRONT/src/store/useAuthStore.js`](FRONT/src/store/useAuthStore.js) | `POST /auth/login`<br>`POST /auth/switch-branch`<br>`GET /auth/menu` |
| **`empresaController`** | [`FRONT/src/modules/manager/controllers/empresa.js`](FRONT/src/modules/manager/controllers/empresa.js) | `GET /empresas`<br>`GET /empresas/:id`<br>`POST /empresas`<br>`PUT /empresas/:id`<br>`DELETE /empresas/:id`<br>`GET /empresas/:id/modulos`<br>`POST /empresas/:id/modulos` |
| **`sucursalController`** | [`FRONT/src/modules/manager/controllers/sucursal.js`](FRONT/src/modules/manager/controllers/sucursal.js) | `GET /sucursales`<br>`GET /sucursales/:id`<br>`POST /sucursales`<br>`PUT /sucursales/:id`<br>`DELETE /sucursales/:id` |
| **`almacenController`** | [`FRONT/src/modules/manager/controllers/almacen.js`](FRONT/src/modules/manager/controllers/almacen.js) | `GET /almacenes`<br>`GET /almacenes/:id`<br>`POST /almacenes`<br>`PUT /almacenes/:id`<br>`DELETE /almacenes/:id` |
| **`cajaController`** | [`FRONT/src/modules/manager/controllers/caja.js`](FRONT/src/modules/manager/controllers/caja.js) | `GET /cajas`<br>`GET /cajas/:id`<br>`POST /cajas`<br>`PUT /cajas/:id`<br>`DELETE /cajas/:id`<br>`GET /tipos-comprobante`<br>`GET /usuarios` |
| **`usuarioController`** | [`FRONT/src/modules/manager/controllers/usuario.js`](FRONT/src/modules/manager/controllers/usuario.js) | `GET /usuarios`<br>`GET /usuarios/:id`<br>`POST /usuarios`<br>`PUT /usuarios/:id`<br>`DELETE /usuarios/:id`<br>`GET /usuarios/:id/accesos`<br>`POST /usuarios/:id/accesos`<br>`PUT /usuarios/:id/accesos/:accesoId`<br>`DELETE /usuarios/:id/accesos/:accesoId` |
| **`rolController`** | [`FRONT/src/modules/manager/controllers/rol.js`](FRONT/src/modules/manager/controllers/rol.js) | `GET /roles`<br>`GET /roles/:id`<br>`POST /roles`<br>`PUT /roles/:id`<br>`DELETE /roles/:id`<br>`GET /roles/:id/permisos`<br>`POST /roles/:id/permisos` |
| **`moduloController`** | [`FRONT/src/modules/manager/controllers/modulo.js`](FRONT/src/modules/manager/controllers/modulo.js) | `GET /modulos`<br>`GET /modulos/:id`<br>`POST /modulos`<br>`PUT /modulos/:id`<br>`DELETE /modulos/:id` |
| **`permisoController`** | [`FRONT/src/modules/manager/controllers/permiso.js`](FRONT/src/modules/manager/controllers/permiso.js) | `GET /permisos` |
| **`configuracionController`** | [`FRONT/src/modules/manager/controllers/configuracion.js`](FRONT/src/modules/manager/controllers/configuracion.js) | Gestión de configuraciones de sistema y empresa (`/configuraciones`, `/empresas/:id/configuraciones`). |
| **`cajaOperativaController`** | [`FRONT/src/modules/caja/controllers/caja.js`](FRONT/src/modules/caja/controllers/caja.js) | Turnos, apertura, movimientos manuales, arqueos y cierre (`/cajas/turnos/*`). |
| **`combosController`** | [`FRONT/src/modules/combos/controller/combos.js`](FRONT/src/modules/combos/controller/combos.js) | CRUD de combos promocionales (`/combos`). |
| **`facturacionController`** | [`FRONT/src/modules/facturacion/controllers/facturacion.js`](FRONT/src/modules/facturacion/controllers/facturacion.js) | Operaciones de facturación electrónica. |
| **`stockController`** | [`FRONT/src/modules/stock/controllers/stock.js`](FRONT/src/modules/stock/controllers/stock.js) | Control de stock, ajustes, reinicio masivo, carga masiva y kárdex (`/stock/*`). |
| **`movalmacenController`** | [`FRONT/src/modules/movimientosAlmacen/controllers/movalmacen.js`](FRONT/src/modules/movimientosAlmacen/controllers/movalmacen.js) | `GET /movalmacen`<br>`GET /movalmacen/catalogos`<br>`GET /movalmacen/:id`<br>`GET /movalmacen/:id/auditoria`<br>`POST /movalmacen`<br>`POST /movalmacen/desde-compra/:compraId`<br>`PATCH /movalmacen/:id`<br>`DELETE /movalmacen/:id`<br>`POST /movalmacen/:id/detalles`<br>`PUT /movalmacen/:id/detalles/bulk`<br>`DELETE /movalmacen/:id/detalles/:detId`<br>`POST /movalmacen/:id/procesar` |
| **`notificacionesController`** | [`FRONT/src/modules/notificaciones/controllers/notificaciones.js`](FRONT/src/modules/notificaciones/controllers/notificaciones.js) | `GET /notificaciones`<br>`GET /notificaciones/resumen`<br>`POST /notificaciones/:id/marcar-leida`<br>`POST /notificaciones/marcar-todas-leidas` |
| **`productoController`** | [`FRONT/src/modules/productos/controllers/producto.js`](FRONT/src/modules/productos/controllers/producto.js) | `GET /productos`<br>`GET /productos/:id`<br>`GET /productos/:id/kardex`<br>`GET /productos/precios`<br>`PUT /productos/precios/masivo`<br>`POST /productos`<br>`PUT /productos/:id`<br>`DELETE /productos/:id` |
| **`clienteController`** | [`FRONT/src/modules/clientes/controllers/cliente.js`](FRONT/src/modules/clientes/controllers/cliente.js) | `GET /clientes`<br>`GET /clientes/:id`<br>`POST /clientes`<br>`PUT /clientes/:id`<br>`DELETE /clientes/:id` |
| **`proveedorController`** | [`FRONT/src/modules/proveedores/controllers/proveedor.js`](FRONT/src/modules/proveedores/controllers/proveedor.js) | `GET /proveedores`<br>`GET /proveedores/:id`<br>`POST /proveedores`<br>`PUT /proveedores/:id`<br>`DELETE /proveedores/:id` |
| **`venderController`** | [`FRONT/src/modules/vender/controllers/venderController.js`](FRONT/src/modules/vender/controllers/venderController.js) | `POST /preventas`<br>`PUT /preventas/:id`<br>`POST /ventas`<br>`GET /clientes?q=`<br>`GET /utils/consulta-documento/:tipo/:numero` |
| **`ventaController`** | [`FRONT/src/modules/gestionVentas/controllers/ventaController.js`](FRONT/src/modules/gestionVentas/controllers/ventaController.js) | `GET /ventas`<br>`GET /ventas/:id`<br>`GET /preventas`<br>`GET /preventas/:id`<br>`POST /ventas/:id/anular` |
| **Consultas Sunat / RUC** | [`FRONT/src/modules/manager/components/EmpresaModal.jsx`](FRONT/src/modules/manager/components/EmpresaModal.jsx) | `GET /utils/consulta-documento/RUC/:ruc` |
| **`tablasFijasService`** | [`FRONT/src/utils/tablasFijas.js`](FRONT/src/utils/tablasFijas.js) | Catálogos públicos y fijos (`/api/tipos-comprobante`, `/api/tipos-documento`, `/api/tipos-afectacion-igv`, `/api/tipos-unidades-medida`, `/api/tipos-moneda`, `/api/tipos-metodo-pago`, `/api/tipos-pago`, `/api/tipos-operacion`, `/api/tipos-tributos`, `/api/tipos-existencia`, `/api/tipos-impuesto`, `/api/tipos-factores`, `/api/tipos-stock`, `/api/tipos-motivo-traslado`, `/api/tipos-detraccion`, `/api/tipos-cambio`). |
| **Servidor de Correos** | [`FRONT/server/emailServer.js`](FRONT/server/emailServer.js) | `POST /api/email/send`<br>`GET /api/health` |
---
