import { createBrowserRouter, Navigate } from 'react-router-dom'
import Layout from '../components/layout/Layout.jsx'
import ProtectedRoute from '../components/layout/ProtectedRoute.jsx'
import { RouteErrorBoundary } from '../components/ui/ErrorBoundary.jsx'
import { Login } from '../modules/auth'
import { Dashboard } from '../modules/dashboard'
import { Productos, ConsultadorPrecios } from '../modules/productos'
import { Clientes } from '../modules/clientes'
import { Ventas, Preventas, Vales } from '../modules/gestionVentas'
import { Facturacion } from '../modules/facturacion'
import { Vender, Pagar } from '../modules/vender'
import { Reportes } from '../modules/reportes'
import { Proveedores } from '../modules/proveedores'
import { Caja } from '../modules/caja'
import { Stock } from '../modules/stock'
import { KardexTributario } from '../modules/kardexTributario'
import { MovimientosAlmacen } from '../modules/movimientosAlmacen'
import { Combos } from '../modules/combos'
import { CuentasPorCobrar } from '../modules/cuentasPorCobrar'
import { CuentasPorPagar } from '../modules/cuentasPorPagar'
import { CajaChica } from '../modules/cajaChica'
import { Compras } from '../modules/compras'
import { GuiasRemision } from '../modules/guias'
import { Usuarios, Configuracion, Empresas, Sucursales, Almacenes, Modulos, Roles, PermisosEspeciales, Cajas, CajasChicas, Comunicaciones, Bancos } from '../modules/manager'

export const router = createBrowserRouter([
  {
    path: '/login',
    element: <Login />,
    errorElement: <RouteErrorBoundary />,
  },
  {
    path: '/',
    element: <Layout />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      { path: 'dashboard', element: <Dashboard /> },
      { path: 'vender', element: <Vender /> },
      { path: 'vender/pagar', element: <Pagar /> },
      { path: 'pagar', element: <Pagar /> },
      { path: 'productos', element: <Productos /> },
      { path: 'consultar-precios', element: <ProtectedRoute requirePermission="precios.ver"><ConsultadorPrecios /></ProtectedRoute> },
      { path: 'consulta-precios', element: <Navigate to="/consultar-precios" replace /> },
      { path: 'precios', element: <Navigate to="/consultar-precios" replace /> },
      { path: 'combos', element: <Combos /> },
      { path: 'stock', element: <ProtectedRoute requirePermission="stock.ver"><Stock /></ProtectedRoute> },
      { path: 'kardex-tributario', element: <ProtectedRoute requirePermission="kardex.ver_valorizado"><KardexTributario /></ProtectedRoute> },
      { path: 'movalmacen', element: <ProtectedRoute><MovimientosAlmacen /></ProtectedRoute> },
      // { path: 'kardexprod', element: <ProtectedRoute requirePermission="kardexprod.ver"><Stock /></ProtectedRoute> },
      { path: 'clientes', element: <ProtectedRoute><Clientes /></ProtectedRoute> },
      { path: 'cajas', element: <ProtectedRoute requirePermission="cajas.ver"><Caja /></ProtectedRoute> },
      { path: 'caja-chica', element: <ProtectedRoute requirePermission="caja_chica.ver"><CajaChica /></ProtectedRoute> },
      { path: 'compras', element: <ProtectedRoute requirePermission="listcompras.ver"><Compras /></ProtectedRoute> },
      { path: 'listcompras', element: <ProtectedRoute requirePermission="listcompras.ver"><Compras /></ProtectedRoute> },
      { path: 'listventas', element: <Ventas /> },
      { path: 'facturacion', element: <ProtectedRoute><Facturacion /></ProtectedRoute> },
      { path: 'listfacturacion', element: <ProtectedRoute><Facturacion /></ProtectedRoute> },
      { path: 'guias', element: <ProtectedRoute requirePermission="guias.ver"><GuiasRemision /></ProtectedRoute> },
      { path: 'guias-remision', element: <ProtectedRoute requirePermission="guias.ver"><GuiasRemision /></ProtectedRoute> },
      { path: 'vales', element: <Vales /> },
      { path: 'listvales', element: <Vales /> },
      { path: 'gespreventas', element: <Preventas /> },
      { path: 'cuecobrar', element: <ProtectedRoute requirePermission="cuecobrar.ver"><CuentasPorCobrar /></ProtectedRoute> },
      { path: 'cuentas-por-cobrar', element: <ProtectedRoute requirePermission="cuecobrar.ver"><CuentasPorCobrar /></ProtectedRoute> },
      { path: 'cuepagar', element: <ProtectedRoute requirePermission="cuepagar.ver"><CuentasPorPagar /></ProtectedRoute> },
      { path: 'cuentas-por-pagar', element: <ProtectedRoute requirePermission="cuepagar.ver"><CuentasPorPagar /></ProtectedRoute> },
      { path: 'reportes', element: <Reportes /> },
      { path: 'proveedores', element: <ProtectedRoute><Proveedores /></ProtectedRoute> },

      // Rutas de gestión protegidas (validadas 100% dinámicamente)
      { path: 'usuarios', element: <ProtectedRoute><Usuarios /></ProtectedRoute> },
      { path: 'configuracion', element: <ProtectedRoute><Configuracion /></ProtectedRoute> },
      { path: 'empresas', element: <ProtectedRoute><Empresas /></ProtectedRoute> },
      { path: 'sucursales', element: <ProtectedRoute><Sucursales /></ProtectedRoute> },
      { path: 'almacenes', element: <ProtectedRoute><Almacenes /></ProtectedRoute> },
      { path: 'caja', element: <ProtectedRoute requirePermission="caja.ver"><Cajas /></ProtectedRoute> },
      { path: 'cajas-chicas', element: <ProtectedRoute requirePermission="caja_chica.administrar"><CajasChicas /></ProtectedRoute> },
      { path: 'modulos', element: <ProtectedRoute><Modulos /></ProtectedRoute> },
      { path: 'roles', element: <ProtectedRoute><Roles /></ProtectedRoute> },
      { path: 'permisos', element: <ProtectedRoute requirePermission="roles.ver"><PermisosEspeciales /></ProtectedRoute> },
      { path: 'comunicaciones', element: <ProtectedRoute requirePermission="comunicaciones.ver"><Comunicaciones /></ProtectedRoute> },
      { path: 'bancos', element: <ProtectedRoute requirePermission="bancos.ver"><Bancos /></ProtectedRoute> },
    ],
  },
])
