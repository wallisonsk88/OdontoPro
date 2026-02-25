"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Search, Plus, UserCircle, Phone, Calendar as CalendarIcon, MoreVertical, Loader2 } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuthStore } from "@/store/useAuthStore"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import * as z from "zod"
import { toast } from "sonner"

const patientSchema = z.object({
    name: z.string().min(2, "O nome deve ter pelo menos 2 caracteres."),
    cpf: z.string().optional(),
    phone: z.string().min(8, "Telefone inválido."),
    birth_date: z.string().optional(),
    allergies: z.string().optional(),
    notes: z.string().optional(),
})

type PatientFormValues = z.infer<typeof patientSchema>
type Patient = PatientFormValues & { id: string; created_at: string; status?: string }

export default function PatientsPage() {
    const { clinicId } = useAuthStore()
    const [patients, setPatients] = useState<Patient[]>([])
    const [loading, setLoading] = useState(true)
    const [open, setOpen] = useState(false)
    const [search, setSearch] = useState("")

    const form = useForm<PatientFormValues>({
        resolver: zodResolver(patientSchema),
        defaultValues: {
            name: "",
            cpf: "",
            phone: "",
            birth_date: "",
            allergies: "",
            notes: "",
        },
    })

    const fetchPatients = async () => {
        if (!clinicId) return
        setLoading(true)
        try {
            const { data, error } = await supabase
                .from('patients')
                .select('*')
                .eq('clinic_id', clinicId)
                .order('created_at', { ascending: false })

            if (error) throw error
            setPatients(data || [])
        } catch (err: any) {
            toast.error("Erro ao carregar pacientes: " + err.message)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchPatients()
    }, [clinicId])

    const filteredPatients = patients.filter(p =>
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        (p.cpf && p.cpf.includes(search)) ||
        (p.phone && p.phone.includes(search))
    )

    const onSubmit = async (values: PatientFormValues) => {
        if (!clinicId) return
        try {
            // Clean up empty strings to avoid invalid input syntax for types like date
            const payload: any = { ...values, clinic_id: clinicId }
            if (!payload.birth_date) delete payload.birth_date
            if (!payload.cpf) delete payload.cpf
            if (!payload.allergies) delete payload.allergies
            if (!payload.notes) delete payload.notes

            const { data, error } = await supabase
                .from('patients')
                .insert([payload])
                .select()
                .single()

            if (error) throw error

            toast.success("Paciente cadastrado com sucesso!")
            setOpen(false)
            form.reset()
            setPatients(prev => [data, ...prev])
        } catch (err: any) {
            toast.error("Erro ao cadastrar paciente: " + err.message)
        }
    }

    return (
        <div className="flex-1 space-y-4 p-8 pt-6">
            <div className="flex items-center justify-between space-y-2 mb-6">
                <div>
                    <h2 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-primary to-blue-500 bg-clip-text text-transparent">Pacientes</h2>
                    <p className="text-muted-foreground mt-1 text-lg">Gerencie o cadastro e histórico clínico.</p>
                </div>
                <div className="flex space-x-2">
                    <Dialog open={open} onOpenChange={setOpen}>
                        <DialogTrigger asChild>
                            <Button className="glass shadow-lg transition-all hover:scale-105 hover:bg-primary/90 text-primary-foreground">
                                <Plus className="h-4 w-4 mr-2" />
                                Novo Paciente
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-[425px]">
                            <DialogHeader>
                                <DialogTitle>Novo Paciente</DialogTitle>
                                <DialogDescription>
                                    Preencha os dados do paciente. Clique em salvar quando terminar.
                                </DialogDescription>
                            </DialogHeader>
                            <Form {...form}>
                                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                                    <FormField
                                        control={form.control}
                                        name="name"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Nome Completo *</FormLabel>
                                                <FormControl>
                                                    <Input placeholder="João da Silva" {...field} />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        control={form.control}
                                        name="phone"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Telefone *</FormLabel>
                                                <FormControl>
                                                    <Input placeholder="(11) 98765-4321" {...field} />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        control={form.control}
                                        name="cpf"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>CPF</FormLabel>
                                                <FormControl>
                                                    <Input placeholder="000.000.000-00" {...field} />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    {/* Additional Optional Fields can go here */}
                                    <div className="flex justify-end pt-4 flex-col sm:flex-row gap-2">
                                        <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => setOpen(false)}>
                                            Cancelar
                                        </Button>
                                        <Button type="submit" className="w-full sm:w-auto" disabled={form.formState.isSubmitting}>
                                            {form.formState.isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                            Salvar Paciente
                                        </Button>
                                    </div>
                                </form>
                            </Form>
                        </DialogContent>
                    </Dialog>
                </div>
            </div>

            <Card className="glass-card shadow-md border-t-4 border-t-primary">
                <CardHeader>
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                        <div>
                            <CardTitle className="text-xl">Lista de Pacientes</CardTitle>
                            <CardDescription>Busque e gerencie seus pacientes.</CardDescription>
                        </div>
                        <div className="relative w-full sm:w-72 shadow-sm rounded-md">
                            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                            <Input
                                type="text"
                                placeholder="Buscar por nome..."
                                className="w-full bg-background/50 backdrop-blur-sm pl-10"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                    {loading ? (
                        <div className="flex justify-center p-12">
                            <Loader2 className="h-10 w-10 animate-spin text-primary/50" />
                        </div>
                    ) : filteredPatients.length === 0 ? (
                        <div className="text-center p-12 flex flex-col items-center justify-center">
                            <div className="h-20 w-20 bg-muted/50 rounded-full flex items-center justify-center mb-4">
                                <Search className="h-10 w-10 text-muted-foreground" />
                            </div>
                            <h3 className="text-lg font-semibold">Nenhum paciente encontrado.</h3>
                            <p className="text-muted-foreground mt-1">Tente buscar por um nome ou termo diferente.</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {filteredPatients.map(p => (
                                <div key={p.id} className="flex flex-col rounded-xl border bg-card/50 backdrop-blur-sm p-5 shadow-sm hover:shadow-md transition-all group">
                                    <div className="flex items-center justify-between mb-4">
                                        <div className="flex items-center gap-3">
                                            <div className="bg-primary/10 p-2.5 rounded-full text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                                                <UserCircle className="h-6 w-6" />
                                            </div>
                                            <div>
                                                <p className="font-bold text-lg leading-tight truncate w-[180px] sm:w-[200px]">{p.name}</p>
                                                <p className="text-sm text-muted-foreground mt-0.5 max-w-[150px] truncate">{p.cpf || 'CPF não informado'}</p>
                                            </div>
                                        </div>
                                        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground group-hover:text-foreground">
                                            <MoreVertical className="h-4 w-4" />
                                        </Button>
                                    </div>
                                    <div className="space-y-2 mt-auto text-sm text-muted-foreground">
                                        <div className="flex items-center gap-2">
                                            <Phone className="h-4 w-4" />
                                            <span>{p.phone}</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <CalendarIcon className="h-4 w-4" />
                                            <span>Desde: {new Date(p.created_at).toLocaleDateString('pt-BR')}</span>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    )
}
