import { create } from 'zustand'

export const useAuthStore = create(set => ({
  accessToken: null,
  user: null,
  setAuth: (accessToken, user) => set({ accessToken, user }),
  setAccessToken: token => set({ accessToken: token }),
  clearAuth: () => set({ accessToken: null, user: null }),
}))
