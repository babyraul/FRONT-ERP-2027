### 1. ANTES DE PROGRAMAR (Obligatorio, no escribas código aún)
- **Objetivo verificable:** Define en 1 línea qué debe pasar para dar esto por terminado y cómo se probará.
- **Simulación de fallo:** Imagina que esto salió mal. Lista exactamente las **3 causas más probables y cómo las evitarás**:
  1. [Causa 1] -> [Prevención en el código]
  2. [Causa 2] -> [Prevención en el código]
  3. [Causa 3] -> [Prevención en el código]
Ejemplo:
- Variables o identificadores huérfanos / ReferenceError
- Incompatibilidad de contratos o nombres de campos en desestructuración
- Falta de verificación en caliente / linter del archivo modificado

### 2. AL PROGRAMAR
- **Simplicidad primero:** Usa el mínimo de código posible para resolver el problema. Sin sobre-ingeniería ni abstracciones innecesarias.
- **Cambios quirúrgicos:** Toca SOLO las líneas y archivos estrictamente necesarios. Prohibido refactorizar, formatear o renombrar código vecino que no se pidió.
- **Aplica las 3 prevenciones** definidas en el paso 1.

### 3. AL TERMINAR
- Indica el comando o prueba exacta para verificar que el objetivo se cumplió.

*(Excepción: Si escribo `[FAST]` al inicio, salta el paso 1 y dame solo el cambio quirúrgico).*

### 4. ESTÁNDAR DE TABLAS
- Para listados principales usa siempre `<DataTable />` (`src/components/ui/DataTable.jsx`).
- Para tablas personalizadas (edición en lote, modales o resúmenes), usa siempre las clases globales `.table-container` y `.table-thead` definidas en `src/index.css` (estilo `glass-card` + cabecera `sticky` con `backdrop-blur-md`). Prohibido usar contenedores `bg-white` planos en tablas.
- **Tabla directa con fondo translúcido estándar (`glass-card`):** Renderizar `<DataTable />` y `.table-container` directamente en la vista sin envolverlos en contenedores opacos `<div className="bg-white dark:bg-slate-900 ...">` adicionales, preservando el fondo blanco semitransparente estándar (`glass-card`, como en `Ventas.jsx`, `Preventas.jsx` y `CuentasPorCobrar.jsx`).
- **Ordenamiento DESC en listados de productos:** Toda vista y endpoint que liste productos debe ordenarlos de forma descendente determinista (`created_at DESC`, correlativo numérico `codigo DESC`, `id DESC`).

### 5. ESTÁNDAR DE MODALES Y BOTONES
- **Modales de formulario:** Siguen el diseño de `src/modules/productos/components/ProductoModal.jsx` (inputs `.input-field` de `src/index.css`, labels `block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1`, sub-header sticky con píldoras cuando existan pestañas).
- **Campos, selectores y botones inline unificados:** Prohibido declarar constantes de estilo privadas por archivo (`fieldCls`, `labelCls`, etc.). Todo `<input>`/`<textarea>` debe usar la clase global `.input-field` (`px-3 py-2 border-2 rounded-xl text-sm font-medium`), alineada en altura y tipografía con `<SearchableSelect />` (`px-3 py-2`). Cuando un botón de `src/components/ui/ActionButtons.jsx` (ej. `<NewButton />`) acompañe una fila de formulario (`items-end`), debe igualar la altura de los campos (`size="md"` / `h-[40px] px-4 shrink-0`) y las tablas embebidas `.table-container` deben mantener borde y sombra marcados (`border-2 rounded-xl shadow-md`) para diferenciarse del formulario.
- **Variantes permitidas en `Modal.jsx`:** Solo `inline` (por defecto, cubriendo la lista vía `ActionSection`) y `modal` (centrado sobre `document.body` vía `createPortal` para diálogos o modales anidados). Prohibido usar `variant="drawer"`.
- **Botón de creación (`<NewButton />`):** Obligatorio en todo el proyecto para acciones de crear/nuevo/registrar en cabeceras (`PageHeader`), siguiendo el estándar de `src/modules/productos/pages/Productos.jsx` (`variant="primary"`, `size="sm"`, `icon={PlusIcon}`). Prohibido usar `<button>` nativos.
- **Botones de exportación (`<ExportExcelButton />` y `<ExportPdfButton />`):** Obligatorios en todo el proyecto para exportar a Excel o PDF/imprimir. Prohibido usar `<button>` nativos o `<Button>` manuales.
- **Otros botones de cabecera / toolbar (`<ToolbarActionButton />`):** Obligatorio para acciones secundarias, masivas o críticas en `PageHeader` (ej. Carga Masiva, Ingreso Masivo, Cobro/Pago Masivo, Procesar Vales, Categorías, Cerrar Turno/Sesión, Reiniciar Stock), siguiendo el estándar de `src/modules/stock/pages/Stock.jsx` (`variant="secondary"` por defecto, `size="md"`, o `variant="danger"` para acciones críticas). Prohibido usar `<button>` nativos en `PageHeader`.
- **Botón de búsqueda estándar:** Usar `<SearchButton />` de `src/components/ui/ActionButtons.jsx` con los colores del sistema (`#01a59c`).
- **Selectores estándar:** Todo selector debe usar `<SearchableSelect />` (`src/components/ui/SearchableSelect.jsx`). Prohibido usar `<select>` nativos.
- **Confirmaciones estándar:** Toda confirmación de acción (inactivar, eliminar, anular, cancelar, etc.) debe usar `<ModalConfirmacion />` (`src/components/ui/ModalConfirmacion.jsx`) con `isLoading` durante la petición. Prohibido usar `window.confirm()` / `confirm()` / `alert()` nativos para confirmar. Cuando se utilice `<Modal />` para un diálogo de confirmación, siempre debe pasar explícitamente `variant="modal"` (nunca `inline`).
- **Suspensión vs Eliminación:** La eliminación física no está permitida en el proyecto; cuando el backend realiza borrado lógico (`activo = false`), los modales de confirmación, botones, títulos y toasts deben decir **Suspensión / Suspender** (nunca **Eliminación / Eliminar**) para indicar que el registro pasará a estado inactivo/suspendido y podrá reactivarse.
- **Menús flotantes de acciones (`FloatingMenu.jsx` / `RowActionMenu.jsx`):** Todo menú desplegable de opciones por fila en tablas o acciones flotantes debe usar `src/components/ui/FloatingMenu.jsx` (vía `RowActionMenu.jsx` para filas de `<DataTable />`), manteniendo la paleta formal y sobria (`slate`, `#01a59c`, `rose` solo para acciones destructivas/anular).

### 6. ESTÁNDAR DE RECARGA Y ANIMACIÓN EN PAGES
- Toda página que cargue datos desde API debe incluir `<RefreshButton />` (`src/components/ui/ActionButtons.jsx`) en `<PageHeader actions={...} />` (o barra superior de acciones si no usa `PageHeader`), siguiendo el estándar de `src/modules/productos/pages/Productos.jsx`.
- Usar siempre el hook `useRefresh(fetchFn, loading)` (`src/hooks/useRefresh.js`), que bloquea doble clic, asegura una duración mínima visible de `350ms` (`Promise.all` con `setTimeout`) y retorna `{ isRefreshing, isLoading, handleRefresh }`.
- Conectar `onClick={handleRefresh}` y `loading={isLoading}` en `<RefreshButton />`, pasar `loading={isLoading}` directamente a `<DataTable />` (prohibido ocultar `<DataTable />` detrás de `{loading ? <Spinner /> : <DataTable />}`), y deshabilitar exportaciones mientras `isLoading` sea `true`. En tablas personalizadas (`.table-container`), renderizar `<ListSkeleton rows={5} />` en `<tbody>` durante `isLoading`.

### 7. ESTÁNDAR DE TARJETAS DE RESUMEN (KPIs)
- Todo bloque de tarjetas KPI o resumen de métricas en vistas y modales debe usar `<KpiSummary />` (`src/components/ui/KpiSummary.jsx`), basado en el diseño minimalista de `src/modules/cuentasPorCobrar/pages/CuentasPorCobrar.jsx`.
- Prohibido usar cajas con fondo (`bg-white`, `bg-slate-50`, `bg-zinc-100`, `.card`), sombras, bordes perimetrales o íconos decorativos en resúmenes de métricas: usar texto centrado con divisores verticales (`divide-slate-200 dark:divide-slate-700`), valores `text-2xl font-semibold tabular-nums` y los tonos sobrios (`default`, `teal`, `muted`, `danger`).

### 8. ESTÁNDAR DE FECHAS EN LISTADOS
- En toda lista, tabla (`<DataTable />` o `.table-container`) y exportación de datos, las fechas deben mostrarse siempre en formato `DD/MM/YYYY hh:mm a.m./p.m.` (ejemplo: `14/12/2026 12:51 p.m.`).
- Usar siempre la función global `formatearFechaHora` de `src/utils/Operaciones.js`. Prohibido formatear fechas manualmente con `toLocaleString()`, `toLocaleDateString()`, `toLocaleTimeString()` o `.slice(0, 10)` al mostrarlas en listados.

### 9. ESTÁNDAR DE NOTIFICACIONES (TOAST)
- Prohibido usar `alert()` o `window.alert()` nativos del navegador en cualquier componente, página, hook o utilidad del proyecto.
- Toda notificación al usuario (éxito, error, advertencia o información) debe usar siempre el sistema global `toast` de `src/utils/toast.js` (`toast.success`, `toast.error`, `toast.warning`, `toast.info`).