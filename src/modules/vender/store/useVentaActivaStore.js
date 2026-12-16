import { create } from 'zustand'
import { calcularTotalesVenta } from '../../../utils/Operaciones.js'

export function calcularTarifaAutomatica(item = {}, cantidad = 1) {
  const cant = Number(cantidad || 0)
  const precioVenta = Number(item.precio ?? item.precio_venta ?? 0)
  const precioMayor = Number(item.precio_mayor || 0)
  const precioEspecial = Number(item.precio_especial || 0)
  const minMayor = Math.max(0, Number(item.cantidad_minima_mayor || 0))
  const minEspecial = Math.max(0, Number(item.cantidad_minima_especial || 0))

  if (precioEspecial > 0 && minEspecial > 0 && cant >= minEspecial) {
    return { tarifa: 'especial', precio_unitario: precioEspecial }
  }
  if (precioMayor > 0 && minMayor > 0 && cant >= minMayor) {
    return { tarifa: 'mayor', precio_unitario: precioMayor }
  }
  return { tarifa: 'menor', precio_unitario: precioVenta }
}

export const useVentaActivaStore = create((set, get) => ({
  preventaId: null,
  tipoDocumento: 'boleta', // 'factura', 'boleta', 'vale'
  cliente: {
    id: '00000000-0000-0000-0000-000000000000',
    tipo_documento_id: '1',
    numero_documento: '99999999',
    nombre_razon_social: 'VARIOS'
  },
  placa: '',
  cartItems: [],

  setPreventaId: (preventaId) => set({ preventaId }),
  setTipoDocumento: (tipoDocumento) => set({ tipoDocumento }),
  setCliente: (cliente) => set({ cliente }),
  setPlaca: (placa) => set({ placa }),
  setCartItems: (updater) =>
    set((state) => ({
      cartItems: typeof updater === 'function' ? updater(state.cartItems) : updater
    })),

  agregarItem: (item) => {
    const current = get().cartItems
    const idx = current.findIndex((i) => i.uniqueId === item.uniqueId)
    if (idx >= 0) {
      const updated = [...current]
      const nextCant = Number((updated[idx].cantidad + 1).toFixed(2))
      const auto = updated[idx].tarifa_manual ? null : calcularTarifaAutomatica(updated[idx], nextCant)
      updated[idx] = {
        ...updated[idx],
        cantidad: nextCant,
        ...(auto || {})
      }
      set({ cartItems: updated })
    } else {
      const auto = calcularTarifaAutomatica(item, 1)
      set({
        cartItems: [
          ...current,
          {
            ...item,
            cantidad: 1,
            descuento: 0,
            precio_unitario: auto.precio_unitario,
            tarifa: auto.tarifa,
            tarifa_manual: false
          }
        ]
      })
    }
  },

  updateCantidad: (uniqueId, cantidad) => {
    set({
      cartItems: get().cartItems.map((item) => {
        if (item.uniqueId !== uniqueId) return item
        const nextCant = Math.max(0.01, cantidad)
        const auto = item.tarifa_manual ? null : calcularTarifaAutomatica(item, nextCant)
        return { ...item, cantidad: nextCant, ...(auto || {}) }
      })
    })
  },

  updatePrecio: (uniqueId, precio_unitario) => {
    set({
      cartItems: get().cartItems.map((item) =>
        item.uniqueId === uniqueId ? { ...item, precio_unitario: Math.max(0, precio_unitario) } : item
      )
    })
  },

  updateDescuento: (uniqueId, descuento) => {
    set({
      cartItems: get().cartItems.map((item) =>
        item.uniqueId === uniqueId ? { ...item, descuento: Math.max(0, descuento) } : item
      )
    })
  },

  updateTarifa: (uniqueId, tarifa) => {
    set({
      cartItems: get().cartItems.map((item) => {
        if (item.uniqueId !== uniqueId) return item
        let nuevoPrecio = item.precio
        if (tarifa === 'mayor' && item.precio_mayor > 0) {
          nuevoPrecio = item.precio_mayor
        } else if (tarifa === 'especial' && item.precio_especial > 0) {
          nuevoPrecio = item.precio_especial
        }
        return { ...item, tarifa, tarifa_manual: true, precio_unitario: nuevoPrecio }
      })
    })
  },

  removeItem: (uniqueId) => {
    set({ cartItems: get().cartItems.filter((item) => item.uniqueId !== uniqueId) })
  },

  clearVenta: () => {
    set({
      preventaId: null,
      cartItems: [],
      placa: '',
      cliente: {
        id: '00000000-0000-0000-0000-000000000000',
        tipo_documento_id: '1',
        numero_documento: '99999999',
        nombre_razon_social: 'VARIOS'
      }
    })
  },

  getTotales: () => {
    return calcularTotalesVenta(get().cartItems)
  }
}))
