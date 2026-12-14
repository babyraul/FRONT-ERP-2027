# 📊 Estado del Proyecto y Matriz de Conciliación — pERP-2027

> **Enfoque de Negocio:** ERP Multi-Tenant para **Markets y Comercios de Productos Terminados**, con arquitectura escalable (Multi-Empresa, Multi-Sucursal, Multi-Almacén, POS de alta concurrencia, Facturación/SIRE SUNAT, Kárdex Tributario 13.1 y Tesorería).  
> **Propósito del Documento:** Registro vivo de seguimiento para conciliar el estado real entre **Base de Datos**, **Backend (`BACK`)**, **Frontend (`FRONT`)**, **Reglas de Negocio (`ReglasERP.txt`)**, **RBAC** y **Pruebas Automatizadas** a medida que avanza el desarrollo.  
> **Última Conciliación:** `2026-12-11`

---

## 1. 🧭 Resumen Ejecutivo de Salud del Proyecto

| Capa | Stack / Tecnología | Estado General | Observación Clave |
| :--- | :--- | :---: | :--- |
| **Base de Datos** | PostgreSQL 18 + Drizzle ORM | 🟢 **Consolidado** | Esquema unificado en `BACK/src/db/schema.js` y `FRONT/ERPEstructuraDB.txt` (`0000`–`0002_cuentas_por_cobrar.sql`). |
| **Backend (`BACK`)** | Node.js + Fastify v4 + Zod + Vitest | 🟢 **Muy Avanzado** | 14 módulos DDD operativos, workers Outbox/Alertas/Expiración, idempotencia HTTP (`Idempotency-Key`) y `FOR UPDATE`. |
| **Frontend (`FRONT`)** | React 18 + Vite 5 + Tailwind + Zustand + TanStack Table | 🟡 **En Conciliación** | POS, Ventas, Vales, Preventas, Catálogo, Stock, Movimientos, Caja, Caja Chica, Compras/SIRE, CxC y CxP operativos; faltan UIs de Kárdex Tributario 13.1 y Monitor WhatsApp. |
| **Documentación** | `ReglasERP.txt` (`R01`–`R180`), `backend_index.md`, `frontend_index.md` | 🟢 **Actualizado** | Índices de `BACK` y `FRONT` recién sincronizados con la estructura real del código. |

---

## 2. 🧩 Matriz de Conciliación por Módulo (BD ↔ BACK ↔ FRONT ↔ Reglas ↔ Tests)

> **Leyenda:** ✅ Completo y conciliado · 🟡 Parcial / Requiere conciliación · 🚧 Pendiente de UI o integración · ❌ Pendiente total

| # | Módulo / Dominio | BD (`ERPEstructuraDB` / `schema.js`) | Backend (`BACK/src/modules/`) | Frontend (`FRONT/src/modules/`) | Reglas Clave (`ReglasERP.txt`) | Tests (`BACK/tests/unit` · `FRONT/tests/unit`) | Estado |
| :-: | :--- | :---: | :---: | :---: | :--- | :--- | :---: |
| 1 | **Auth, Sesiones y Multi-Tenancy** | ✅ | ✅ `auth/` | ✅ `auth/` (`/login`) | `R01`–`R05`, `R12` | `auth_service.test.js`, `rbac.permissions.test.js`, `rls.isolation.test.js` | ✅ **Conciliado** |
| 2 | **Manager (Empresas, Sedes, Almacenes, Cajas, Roles, Permisos, Config)** | ✅ | ✅ `manager/` | ✅ `manager/` | `R03`–`R11` | `usuarios.security.test.js` · `RolPermisosModal.test.jsx` | ✅ **Conciliado** |
| 3 | **Clientes y Límites de Crédito** | ✅ | ✅ `clientes/` | ✅ `clientes/` (`/clientes`) | `R17`, `R167` | — | ✅ **Operativo** |
| 4 | **Proveedores** | ✅ | ✅ `proveedores/` | ✅ `proveedores/` (`/proveedores`) | `R64`–`R75` | — | ✅ **Operativo** |
| 5 | **Productos, Presentaciones y Precios Masivos** | ✅ | ✅ `productos/` | ✅ `productos/` (`/productos`, `/precios`, `/consulta-precios`) | `R16`, `R114`–`R127`, `R134`–`R141`, `R174`, `R176` | `conciliacion.almacen_productos.test.js` | ✅ **Conciliado** |
| 6 | **Combos Promocionales** | ✅ | ✅ `combos/` | ✅ `combos/` (`/combos`) | `R18`–`R19`, `R23`, `R123`, `R138` | — | ✅ **Conciliado** |
| 7 | **Stock Operativo y Kárdex Físico** | ✅ | ✅ `stock/` | ✅ `stock/` (`/stock`) | `R20`–`R23`, `R113`–`R120`, `R175` | `conciliacion.almacen_productos.test.js` | ✅ **Conciliado** |
| 8 | **Movimientos de Almacén, Lotes y Tránsito** | ✅ | ✅ `movimientosAlmacen/` | ✅ `movimientosAlmacen/` (`/movalmacen`) | `R24`, `R49`, `R54`, `R55`, `R64`, `R124`, `R125`, `R136`–`R139` | `movimientosAlmacen.routes.test.js` · `MovimientosAlmacen.test.jsx` | ✅ **Conciliado** |
| 9 | **Kárdex Tributario Valorizado (Formato 13.1)** | ✅ | ✅ `stock/` + `kardexTributarioWorker` | 🚧 *(Pendiente UI)* | `R97`–`R112` | `kardex.tributario.test.js` | 🚧 **Backend completo; falta vista en `FRONT`** |
| 10 | **POS (`Vender` / `Pagar`) y Pre-Ventas** | ✅ | ✅ `ventas/` + `preventasExpirationWorker` | ✅ `vender/` + `gestionVentas/Preventas` | `R25`–`R30`, `R160`–`R161`, `R167`–`R170` | — | ✅ **Operativo** |
| 11 | **Gestión de Ventas (`Ventas.jsx`), Vales y Facturación** | ✅ | ✅ `ventas/` | ✅ `gestionVentas/`, `facturacion/` | `R162`–`R166`, `R177`–`R180` | — | 🟡 **Operativo** *(pendiente envío XML/CDR SUNAT real)* |
| 12 | **Cuentas por Cobrar (`CUECOBRAR`)** | ✅ (`0002`) | ✅ `cuentasPorCobrar/` | ✅ `cuentasPorCobrar/` (`/cuecobrar`) | `R170`–`R173`, `R179` | *(Falta suite dedicada en `BACK/tests/unit`)* | ✅ **Conciliado (Backend + UI)** |
| 13 | **Cuentas por Pagar (`CUEPAGAR`)** | ✅ | ✅ `cuentasPorPagar/` | ✅ `cuentasPorPagar/` (`/cuepagar`) | `R64`, `R76`–`R86`, `R179` | `cuentasPorPagar.test.js` | ✅ **Conciliado (Backend + UI)** |
| 14 | **Caja, Turnos y Arqueos POS** | ✅ | ✅ `caja/` | ✅ `caja/` (`/caja`) | `R31`–`R37` | — | ✅ **Operativo** |
| 15 | **Caja Chica Enterprise (`CAJA_CHICA`)** | ✅ | ✅ `cajaChica/` | ✅ `cajaChica/` (`/caja-chica`) | `R89`–`R96` | `cajaChica.test.js` | ✅ **Conciliado (Backend + UI)** |
| 16 | **Compras Enterprise y SIRE (`LISTCOMPRAS`)** | ✅ | ✅ `compras/` | ✅ `compras/` (`/compras`, `/listcompras`) | `R40`–`R41`, `R51`, `R65`–`R75`, `R80`, `R85`–`R88` | `compras.routes.test.js` · `Compras.test.jsx` | ✅ **Conciliado (Backend + UI)** |
| 17 | **Notificaciones In-App y WhatsApp Evolution API** | ✅ | ✅ `notificaciones/` + `inventarioAlertasWorker` | 🟡 `NotificacionesBell.jsx` | `R142`–`R156` | `notificaciones.engine.test.js`, `whatsapp.evolution.test.js` | 🟡 **Falta vista Monitor y Config. WhatsApp** |
| 18 | **Dashboard y Reportes Generales** | — | — | ⚠️ `dashboard/`, `reportes/` | — | — | ⚠️ **Leen stores en memoria en vez de API agregada** |
| 19 | **Guías de Remisión (`GUIAS`) y Notas de Crédito (`07`)** | ✅ (`0002`) | ✅ `guias/` *(NC `07` pendiente)* | ✅ `guias/` (`/guias`) *(NC `07` pendiente)* | `R42`, `R44`, `R181`–`R188` | `guias.test.js` | 🟡 **Guías de Remisión completo; falta NC `07` de ventas** |

---

## 3. ⚠️ Brechas Técnicas y Desfases Detectados (Backlog Priorizado)

### A. Brechas Frontend ↔ Backend (Paridad Funcional)
1. ~~**Compras Enterprise y SIRE (`/api/compras`):**~~ ✅ Implementado en `FRONT/src/modules/compras/` (`Compras.jsx`, `CompraFormModal.jsx`, `DetalleCompraModal.jsx`, `RecepcionCompraModal.jsx`, `NotaCreditoCompraModal.jsx`, `VincularMovimientoModal.jsx`, `SireModals.jsx`, `AnularCompraModal.jsx`, `xmlUblParser.js`) y conectado a `/compras` y `/listcompras`.
2. ~~**Caja Chica (`/api/caja-chica`):**~~ ✅ Implementado en `FRONT/src/modules/cajaChica/` (`/caja-chica`).
3. **Kárdex Tributario Valorizado 13.1 (`/api/stock/tributario/*`):** Worker `kardexTributarioWorker.js` y endpoints operativos en `BACK`; falta pestaña/vista de valorización PEPS/Promedio, cierre de periodos y exportación PLE 13.1 en `FRONT/src/modules/stock/`.
4. ~~**Transferencias en Tránsito (`/api/movalmacen/:id/despachar|recepcionar|revertir-transito`):**~~ ✅ Implementado en `MovimientoTransferenciaModal.jsx`, `RecepcionTransitoModal.jsx` y `MovimientosAlmacen.jsx` (incluye despacho intra/inter-sucursal, recepción con faltantes/Maker-Checker, reversión con motivo obligatorio, lotes/series y `F. Vencimiento`).
5. **Monitor y Configuración WhatsApp (`/api/notificaciones/envios/*`, `/configuracion-whatsapp`):** Falta pantalla administrativa para cola de envíos, reintentos y credenciales Evolution API.
6. **Dashboard y Reportes con datos reales de servidor:** Migrar `Dashboard.jsx` y `Reportes.jsx` de stores en memoria (`useVentasStore`, `useProductosStore`, `useClientesStore`) a endpoints agregados en PostgreSQL.

### B. Desfases RBAC, Rutas y Pruebas Pendientes
- **Desfases RBAC documentados en `BACK/HISTORIAL_MODULOS_PERMISOS.md`:**
  - Permisos referenciados en código pendientes de siembra o unificación en BD: `empresas.modulos`, `productos.vender_bajo_costo`, `configuracion.editar`, `ventas.anular`/`listventas.anular`, y módulo `COMUNICACIONES`.
  - Ruta en BD de `MOVALMACEN` (`/movimientos-almacen`) vs ruta real en React (`/movalmacen`).
  - Verificar que `CUECOBRAR` y `CUEPAGAR` tengan sembrados todos sus permisos base (`cuecobrar.ver`, `cuepagar.ver`) y entradas de menú en `public.modulos` para el `Sidebar`.
- **Pruebas unitarias en `BACK`:** En ejecución previa (`npm --prefix BACK test`), `usuarios.security.test.js` y otra suite presentaron 3 fallos en 2 archivos; además falta crear `tests/unit/cuentasPorCobrar.test.js` como espejo de `cuentasPorPagar.test.js`.

---

## 4. 🚀 Hoja de Ruta y Oportunidades de Escalabilidad (Markets & Productos Terminados)

1. **Corto Plazo — Cierre de Paridad Operativa del Market:**
   - Implementar UI de **Compras Enterprise + Importación XML/SIRE** (`FRONT/src/modules/compras/`).
   - Implementar UI de **Caja Chica** (`FRONT/src/modules/cajaChica/`) y conectar acciones de **Transferencias en Tránsito** entre sucursales.
   - Sembrar/conciliar menú y permisos en PostgreSQL (`CUEPAGAR`, `CUECOBRAR`, `MOVALMACEN`, `COMUNICACIONES`).
2. **Mediano Plazo — Cumplimiento Tributario SUNAT y Omnicanalidad:**
   - Integración de **Emisión Electrónica SUNAT (XML UBL 2.1, firma digital, envío OSE/SUNAT, CDR y PDF A4/Ticket)**.
   - **Notas de Crédito (`07`)** conectadas a `cuentas_por_cobrar` (`R172`), `cuentas_por_pagar` (`R80`) y reversión de inventario.
   - **Guías de Remisión Electrónicas (`09`)** vinculadas a transferencias y ventas.
   - Vista de **Kárdex Tributario 13.1 (PEPS / Promedio)** y **Monitor WhatsApp Evolution API**.
3. **Largo Plazo — Escalabilidad Enterprise:**
   - **Dashboard BI en tiempo real** (rotación de inventario, productos estrella, vencimientos, flujo de caja proyectado CxC vs CxP).
   - **Modo Offline-First / Sync (`api/sync`)** para sucursales con conectividad intermitente en punto de venta.
   - **Listas de precios por sucursal/canal, promociones por volumen/vigencia y fidelización de clientes.**

---

## 5. 📝 Bitácora de Conciliación y Cambios

> *Registrar aquí cada módulo conciliado, bug resuelto o regla agregada en futuras sesiones.*

| Fecha | Área / Módulo | Cambio / Conciliación Realizada | Referencia |
| :--- | :--- | :--- | :--- |
| `2026-12-10` | **Gestión de Ventas (`Ventas.jsx`)** | Convertida en Lista General de movimientos de la tabla `ventas` sin lógica de validaciones en frontend, mostrando `Boleta`, `Factura` y `Vale`. Se actualizó `ReglasERP.txt` (`R162`, `R163`, `R180`). | `FRONT/src/modules/gestionVentas/pages/Ventas.jsx`, `FRONT/ReglasERP.txt` |
| `2026-12-10` | **Cuentas por Pagar (`CUEPAGAR`)** | Implementación completa del módulo Frontend (`CuentasPorPagar.jsx`, modales de detalle, pago, pago masivo y reprogramación, rutas `/cuepagar`). Auditoría y corrección en `BACK`: `pagoMasivo` atómico, validación de saldo en `CAJA_TURNO`, anti-duplicidad de voucher, extorno compensatorio en caja, sincronización de `compra.estado_pago` y aislamiento RLS. | `FRONT/src/modules/cuentasPorPagar/`, `BACK/src/modules/cuentasPorPagar/` |
| `2026-12-10` | **Cuentas por Cobrar (`CUECOBRAR`)** | Auditoría y corrección en `BACK` (`cobroMasivo` atómico, extorno compensatorio en caja, RLS en `listarAuditoria`, anti-duplicidad de voucher) y en `FRONT` (KPIs/Excel estrictos sobre `filteredCuentas`, `CobroMasivoModal.jsx`, botón PDF). | `FRONT/src/modules/cuentasPorCobrar/`, `BACK/src/modules/cuentasPorCobrar/` |
| `2026-12-10` | **Documentación Técnica** | Sincronización de `BACK/backend_index.md` y `FRONT/frontend_index.md` con la estructura real del proyecto y creación de `ESTADO_DEL_PROYECTO.md`. | `BACK/backend_index.md`, `FRONT/frontend_index.md`, `ESTADO_DEL_PROYECTO.md` |
| `2026-12-10` | **Caja Chica (`CAJA_CHICA`)** | Implementación completa del módulo Frontend (`CajaChica.jsx`, modales de fondo fijo, movimientos, cierre/arqueo y detalle de sesión, ruta `/caja-chica`) y actualización de `frontend_index.md` y `ESTADO_DEL_PROYECTO.md`. | `FRONT/src/modules/cajaChica/`, `FRONT/frontend_index.md`, `FRONT/ESTADO_DEL_PROYECTO.md` |
| `2026-12-11` | **Compras Enterprise y SIRE (`LISTCOMPRAS`)** | Correcciones en `BACK` (`schema.usuarios.nombre`, `generarRecepcionAlmacen` con `tipo_movimiento=1` y `estado='Sin procesar'`, `validarNoCombos`, `editarCompra`, validación `R80` en NC, tesorería al contado en `crearObligacionTx`, `GET /api/compras/catalogos`, permisos `listcompras.*`), implementación completa en `FRONT/src/modules/compras/` (`/compras`, `/listcompras`, importación XML UBL 2.1, SIRE, detracción SPOT, recepción en almacén, NC y flujo inverso) y pruebas unitarias (`compras.routes.test.js`, `Compras.test.jsx`). | `BACK/src/modules/compras/`, `FRONT/src/modules/compras/`, `BACK/tests/unit/compras.routes.test.js`, `FRONT/tests/unit/Compras.test.jsx` |
| `2026-12-11` | **Movimientos de Almacén, Lotes y Tránsito (`MOVALMACEN`)** | Ajustes contractuales en `BACK` para transferencias sin proveedor, visibilidad dual origen/destino y stock/lotes de origen; creación en `FRONT` de `MovimientoTransferenciaModal.jsx` y `RecepcionTransitoModal.jsx`, despacho/recepción/reversión de tránsito en `MovimientosAlmacen.jsx` (con `KpiSummary`), soporte de `F. Vencimiento` y lotes/series (`R124`, `R125`, `R136`–`R139`). | `FRONT/src/modules/movimientosAlmacen/`, `BACK/src/modules/movimientosAlmacen/` |
| `2026-12-12` | **Guías de Remisión Electrónica (`GUIAS`)** | Reglas `R181`–`R188` en `ReglasERP.txt`, migración `0002_guias_remision.sql` (`auditoria_guias_remision`, ruta `/guias`, unicidad serie/correlativo e idempotencia), módulo completo `BACK/src/modules/guias/` (GRE `09`/`31`, transporte privado/público, ubigeos, hidratación desde venta sin duplicar stock, RBAC `guias.*`), UI `FRONT/src/modules/guias/` (`GuiasRemision.jsx`, `EmitirGuiaModal.jsx`, `DetalleGuiaModal.jsx`, `AnularGuiaModal.jsx`, PDF/Excel) y `BACK/tests/unit/guias.test.js`. | `BACK/src/modules/guias/`, `FRONT/src/modules/guias/`, `FRONT/ReglasERP.txt`, `BACK/tests/unit/guias.test.js` |
