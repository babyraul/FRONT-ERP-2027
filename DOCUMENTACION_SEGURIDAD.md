# Guía de Arquitectura de Seguridad y Acceso (pERP)

Este documento detalla la estructura del sistema de seguridad Multi-Tenant, Control de Acceso Basado en Roles (RBAC), Niveles Jerárquicos y aislamiento de datos del proyecto. Es **de lectura obligatoria** para cualquier desarrollador que vaya a integrar nuevos módulos o modificar rutas existentes.

---

## 1. El Concepto Multi-Tenant y `active_acceso`

El ERP está diseñado para que un mismo usuario pueda pertenecer a múltiples empresas o sucursales, teniendo un Rol distinto en cada una. 

### En el Frontend (Zustand + JWT)
- El estado de sesión no solo guarda al usuario, sino un arreglo de `accesos`.
- El usuario siempre tiene un **Acceso Activo** (`active_acceso`), que dicta en qué empresa y sucursal está operando en este preciso momento.
- Al cambiar de empresa/sucursal en el header, el frontend negocia un nuevo JWT con el backend (usando el refresh token), y el backend devuelve un JWT firmado donde el nuevo acceso se convierte en el `active_acceso`.

### En el Backend (Fastify)
- El hook de autenticación (`src/plugins/auth.js`) decodifica el JWT.
- Automáticamente extrae las variables del `active_acceso` y las inyecta en la raíz de la petición:
  - `request.user.empresa_id`
  - `request.user.branch_id`
  - `request.user.rol_nivel`
- **Regla de Oro:** NUNCA confíes en IDs enviados por el frontend en el `body` para determinar la empresa del usuario. **Siempre** utiliza `request.user.empresa_id` para garantizar el aislamiento de datos (RLS - Row Level Security).

---

## 2. Permisos Dinámicos (RBAC)

No validamos acceso preguntando "¿Es el usuario un Cajero?". En su lugar, preguntamos "¿Tiene el usuario el permiso `productos.crear`?".

### Nomenclatura Estándar
Los permisos siguen el patrón `modulo.accion`:
- `ver` (GET)
- `crear` (POST)
- `editar` (PUT/PATCH)
- `eliminar` (DELETE)

**Ejemplos:** `sucursales.crear`, `ventas.ver`, `cajas.eliminar`.

### Validación en el Backend
Si utilizas el hook `fastify.authorize`, el backend **infiere automáticamente** el permiso necesario basándose en la URL y el Método HTTP.
Si creas la ruta `POST /api/clientes`, el middleware exigirá silenciosamente el permiso `clientes.crear`. Si el JWT del usuario no contiene ese string en su array de `permisos`, la petición es rebotada automáticamente con un `403 Forbidden`.

---

## 3. Jerarquía de Roles (Niveles)

Para evitar que un "Administrador de Tienda" le dé permisos de "Dueño" a un amigo, los Roles tienen un sistema estricto de **Niveles Numéricos**.

- **Regla de Inversión:** A MENOR número, MAYOR poder.
  - `Nivel 1` = Super Admin / Dueño (El Dios del sistema)
  - `Nivel 50` = Administrador
  - `Nivel 100` = Vendedor Básico

**Lógica Implementada:**
Ningún usuario puede asignar, editar o visualizar un rol que tenga un nivel **menor o igual** al suyo. Un administrador de Nivel 50 solo puede crear roles y asignar roles del Nivel 51 en adelante. Esto está protegido tanto visualmente en el frontend, como a nivel de base de datos en `usuarios.routes.js` y `roles.routes.js`.

---

## 4. Uso del Componente `<Can>` (Frontend)

En React, ocultamos los botones de acciones prohibidas utilizando el componente envoltorio `<Can>`. Esto no es una medida de seguridad absoluta (el backend es la verdadera barrera), sino una herramienta de UX para no frustrar al usuario.

**Sintaxis de uso:**
```jsx
import Can from '@/components/ui/Can'

// Envolver un botón de creación
<Can I="crear" a="productos">
  <button>Nuevo Producto</button>
</Can>

// Envolver una columna de acciones en una tabla
<Can I="editar" a="usuarios">
  <button onClick={handleEdit}>Editar</button>
</Can>
```
*Si el usuario no tiene el permiso requerido, el componente `<Can>` renderizará `null` y el botón desaparecerá.*

---

## 5. Guía: Creando un Nuevo Módulo (Ej. "Gastos")

Cuando debas crear un nuevo módulo, sigue estos pasos rigurosamente para acoplarte al ecosistema de seguridad:

### Paso A: Base de Datos
Asegúrate de que la nueva tabla en `schema.js` tenga las columnas Multi-Tenant obligatorias:
- `empresa_id` (UUID, Foreign Key)
- `branch_id` (UUID, Foreign Key)

### Paso B: Backend (Rutas)
Crea tu archivo `gastos.routes.js`. Si es un CRUD estándar, **utiliza el Factory** para heredar seguridad RLS y validaciones automáticas:

```javascript
const buildCrudRoutes = require('../core/crud.factory')
const schema = require('../db/schema')

async function gastosRoutes(fastify) {
  // El factory injecta automáticamente la protección JWT, authorize() y RLS (Row Level Security)
  const crud = buildCrudRoutes(schema.gastos)
  await crud(fastify)
}
module.exports = gastosRoutes
```

### Paso C: Registro de Permisos
Registra el módulo en la base de datos (o script de sincronización `sync_permisos.js`) para que el sistema sepa que existen los permisos:
- `gastos.ver`, `gastos.crear`, `gastos.editar`, `gastos.eliminar`.

### Paso D: Frontend UI
1. Agrega la ruta en `router/index.jsx` envolviendo el componente en un `ProtectedRoute` (que requiere autenticación).
2. Dentro de tu pantalla `Gastos.jsx`, envuelve el botón de "Añadir Gasto" en `<Can I="crear" a="gastos">`.
3. Evita mandar el `empresa_id` en el cuerpo del formulario POST. Deja que el backend lo infiera del JWT para evitar suplantaciones.

---

## 6. El Rol del "Súper Administrador" (`es_super_admin`)
El campo `es_super_admin` en la tabla `usuarios` (y reflejado en el JWT) otorga inmunidad absoluta en todo el sistema.
- Bypassea completamente el middleware `authorize()` (tiene acceso irrestricto a todos los endpoints).
- Sus consultas en `GenericService` no inyectan filtros RLS (`empresa_id`). Puede ver la data de absolutamente todos los tenants (clientes/empresas) del sistema.
- Su interfaz suele tener opciones extra que se manejan en el frontend verificando `if (user?.es_super_admin)`. **Úsalo con suma precaución.**

---

## 7. Excepciones y Sobreescritura de Permisos (`permissionOverride`)
En ocasiones, un catálogo que normalmente requeriría permisos de lectura propios, necesita ser consultado de forma cruzada para funcionar. Por ejemplo, la ruta `GET /api/modulos` (necesaria para armar el modal de permisos de un Rol).

Para esto, la función `buildCrudRoutes` (Factory) acepta la propiedad `permissionOverride`:
```javascript
// Permite que usuarios con el permiso 'roles.ver' puedan consultar este catálogo de módulos
fastify.register(buildCrudRoutes(schema.modulos, {
  permissionOverride: {
    GET: 'roles.ver' 
  }
}))
```

---

## 8. Integridad Transaccional (`db.transaction`)
Cuando una acción de negocio involucra insertar datos en más de una tabla al mismo tiempo (ej. crear un **usuario** y simultáneamente asignarle su primer **acceso** en otra tabla), ES OBLIGATORIO envolver la operación en una transacción de base de datos.
Esto garantiza que, si algo falla a la mitad, todo se revierta y no queden "usuarios huérfanos". 

```javascript
await db.transaction(async (tx) => {
  const [newUser] = await tx.insert(schema.usuarios).values(userPayload).returning()
  await tx.insert(schema.usuario_accesos).values({ usuario_id: newUser.id, ... })
  return newUser
})
```

---

## 9. Pruebas Unitarias y de Integración (Testing)
Toda nueva regla de seguridad crítica o jerárquica DEBE contar con su prueba automatizada en la carpeta `BACK/tests/unit/`.
- Utilizamos **Vitest** + **Fastify Inject**.
- Mockeamos Drizzle ORM usando `vi.spyOn(db, 'select')` para no alterar la base de datos real.
- Antes de mandar cualquier cambio crítico a producción, ejecuta: `npm run test` en la terminal del backend.

---

> *"Frontend is just UI. Backend is the law."*
> Toda validación visual en React debe estar respaldada por su correspondiente filtro en Fastify.
