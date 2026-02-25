import { create } from 'zustand'
import { User } from '@supabase/supabase-js'

interface AuthState {
    user: User | null
    clinicId: string | null
    setUser: (user: User | null) => void
    setClinicId: (id: string | null) => void
    signOut: () => void
}

export const useAuthStore = create<AuthState>((set) => ({
    user: null,
    clinicId: null,
    setUser: (user) => set({ user }),
    setClinicId: (clinicId) => set({ clinicId }),
    signOut: () => set({ user: null, clinicId: null }),
}))
