"use client"

import { useAuthStore } from "@/store/useAuthStore"
import { useRouter, usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import Link from "next/link"
import {
    LayoutDashboard,
    CalendarDays,
    Users,
    CreditCard,
    Settings,
    LogOut,
    Stethoscope,
    Activity
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { supabase } from "@/lib/supabase"

export default function DashboardLayout({
    children,
}: {
    children: React.ReactNode
}) {
    const router = useRouter()
    const { user, setUser, setClinicId, signOut } = useAuthStore()
    const [isMounted, setIsMounted] = useState(false)

    useEffect(() => {
        setIsMounted(true)
        if (!user) {
            const checkAuth = async () => {
                const { data: { session } } = await supabase.auth.getSession()
                if (!session) {
                    router.push("/login")
                } else {
                    // Re-hydrate store on refresh/hot reload
                    const { data: userData } = await supabase
                        .from('users')
                        .select('clinic_id')
                        .eq('id', session.user.id)
                        .single()

                    if (userData) {
                        setUser(session.user)
                        setClinicId(userData.clinic_id)
                    }
                }
            }
            checkAuth()
        }
    }, [user, router, setUser, setClinicId])

    const handleSignOut = async () => {
        await supabase.auth.signOut()
        signOut()
        router.push("/login")
    }

    const pathname = usePathname()

    // Helper for active links
    const isActive = (path: string) => {
        if (path === '/dashboard' && pathname === '/dashboard') return true
        if (path !== '/dashboard' && pathname.startsWith(path)) return true
        return false
    }

    const navItems = [
        { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
        { name: 'Agenda', path: '/dashboard/agenda', icon: CalendarDays },
        { name: 'Prontuário Rápido', path: '/dashboard/record', icon: Activity },
        { name: 'Odontograma', path: '/dashboard/odontogram', icon: Stethoscope },
        { name: 'Pacientes', path: '/dashboard/patients', icon: Users },
        { name: 'Financeiro', path: '/dashboard/finance', icon: CreditCard },
    ]

    if (!isMounted) return null

    return (
        <div className="flex min-h-screen bg-muted/30">
            {/* Sidebar */}
            <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r bg-background/80 backdrop-blur-xl shadow-sm sm:flex">
                <div className="flex h-16 items-center border-b px-6 font-black text-2xl text-primary gap-2 tracking-tight">
                    <div className="bg-primary/10 p-2 rounded-lg">
                        <Stethoscope className="h-6 w-6 text-primary" />
                    </div>
                    <span>Odonto<span className="text-foreground">SaaS</span></span>
                </div>
                <div className="flex-1 overflow-auto py-6">
                    <nav className="grid items-start px-4 text-sm font-medium gap-1">
                        {navItems.map((item) => {
                            const isCurrent = isActive(item.path)
                            return (
                                <Link
                                    key={item.path}
                                    href={item.path}
                                    className={`flex items-center gap-3 rounded-lg px-3 py-2.5 transition-all duration-200 ${isCurrent
                                        ? 'bg-primary text-primary-foreground shadow-md font-semibold scale-[1.02]'
                                        : 'text-muted-foreground hover:text-primary hover:bg-primary/10'
                                        }`}
                                >
                                    <item.icon className={`h-5 w-5 ${isCurrent ? 'text-primary-foreground' : ''}`} />
                                    {item.name}
                                </Link>
                            )
                        })}
                    </nav>
                </div>
                <div className="mt-auto p-4 flex flex-col gap-2 border-t bg-muted/10">
                    <Link
                        href="/dashboard/settings"
                        className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-all hover:text-primary hover:bg-muted"
                    >
                        <Settings className="h-5 w-5" />
                        Configurações
                    </Link>
                    <Button variant="ghost" className="justify-start gap-3 w-full text-muted-foreground hover:text-destructive hover:bg-destructive/10" onClick={handleSignOut}>
                        <LogOut className="h-5 w-5" />
                        Sair do Sistema
                    </Button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex w-full flex-col sm:pl-64">
                {children}
            </main>
        </div>
    )
}
