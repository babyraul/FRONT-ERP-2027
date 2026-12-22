import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import api from '../utils/api'
import { useFactoresStore } from './useFactoresStore'
import { usePrintCacheStore } from './usePrintCacheStore'

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      refreshToken: null,
      isAuthenticated: false,
      menu: [],
      isSyncing: false,
      lastSyncedAt: 0,

      setToken: (token) => set({ token }),

      login: async (usuario, password) => {
        try {
          const response = await api.post('/auth/login', { usuario, password })
          const { access_token, refresh_token, user } = response.data
          set({
            user,
            token: access_token,
            refreshToken: refresh_token || null,
            isAuthenticated: true,
          })
          // Cargar factores de conversión del sistema (PRECIO / VOLUMEN)
          useFactoresStore.getState().fetchFactores()
          return { success: true }
        } catch (error) {
          console.error('Error de login:', error)
          const errorMsg = error.response?.data?.message || 'Error de conexión'
          return { success: false, message: errorMsg }
        }
      },

      switchBranch: async (branch_id) => {
        try {
          const response = await api.post('/auth/switch-branch', { branch_id })
          const { access_token, refresh_token, user } = response.data
          // Re-hidratamos el usuario con el nuevo contexto y su nuevo array de permisos
          set((state) => ({
            user,
            token: access_token,
            refreshToken: refresh_token || state.refreshToken,
          }))
          usePrintCacheStore.getState().invalidateCache()
          
          // Refrescamos el menú porque los módulos permitidos pueden haber cambiado para esta nueva sucursal
          await get().fetchMenu()
          
          return { success: true }
        } catch (error) {
          console.error('Error al cambiar de sucursal:', error)
          const errorMsg = error.response?.data?.message || 'Error de conexión'
          return { success: false, message: errorMsg }
        }
      },

      fetchMenu: async () => {
        try {
          const response = await api.get('/auth/menu')
          set({ menu: response.data || [] })
          return { success: true, data: response.data }
        } catch (error) {
          console.error('Error fetching menu:', error)
          return { success: false }
        }
      },

      syncSession: async ({ force = false } = {}) => {
        const { isAuthenticated, token, isSyncing, lastSyncedAt } = get()
        if (!isAuthenticated || !token || isSyncing) {
          return { success: false, skipped: true }
        }
        if (!force && Date.now() - lastSyncedAt < 30000) {
          return { success: true, skipped: true }
        }

        set({ isSyncing: true })
        try {
          const response = await api.post('/auth/sync-session')
          const { access_token, user } = response.data
          set({
            user,
            token: access_token,
            lastSyncedAt: Date.now(),
          })
          await get().fetchMenu()
          return { success: true }
        } catch (error) {
          console.error('Error al sincronizar sesión:', error)
          return { success: false }
        } finally {
          set({ isSyncing: false })
        }
      },

      logout: () => {
        // Opcional: podrías hacer un api.post('/auth/logout') aquí
        usePrintCacheStore.getState().invalidateCache()
        set({ user: null, token: null, refreshToken: null, isAuthenticated: false, menu: [] })
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        refreshToken: state.refreshToken,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
)
