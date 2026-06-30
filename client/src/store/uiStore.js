import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const useUiStore = create(persist(
  set => ({
    sidebarOpen: true,
    mobileSidebarOpen: false,
    theme: 'system',
    toggleSidebar: () => set(s => ({ sidebarOpen: !s.sidebarOpen })),
    setMobileSidebarOpen: (open) => set({ mobileSidebarOpen: open }),
    setTheme: theme => set({ theme }),
  }),
  { name: 'finfast-ui', partialize: s => ({ sidebarOpen: s.sidebarOpen, theme: s.theme }) }
))
