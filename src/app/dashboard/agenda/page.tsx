"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Loader2 } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuthStore } from "@/store/useAuthStore"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import * as z from "zod"
import { toast } from "sonner"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"

const appointmentSchema = z.object({
    patient_id: z.string().min(1, "Selecione um paciente."),
    datetime: z.string().min(1, "Data e hora são obrigatórias."),
    duration: z.number().min(1).max(8),
    status: z.enum(["scheduled", "confirmed", "done", "canceled"]),
    notes: z.string().optional(),
})

type AppointmentFormValues = z.infer<typeof appointmentSchema>
type Appointment = {
    id: string;
    datetime: string;
    status: string;
    notes?: string;
    patients: { name: string };
    // Using metadata for duration locally since the schema didn't include it. We will derive it or save in notes for MVP.
}

export default function AgendaPage() {
    const { clinicId, user } = useAuthStore()
    const [appointments, setAppointments] = useState<any[]>([])
    const [patients, setPatients] = useState<{ id: string; name: string }[]>([])
    const [loading, setLoading] = useState(true)
    const [open, setOpen] = useState(false)
    const [selectedAppt, setSelectedAppt] = useState<Appointment | null>(null)
    const [updatingStatus, setUpdatingStatus] = useState(false)

    const hours = Array.from({ length: 11 }, (_, i) => i + 8) // 8:00 to 18:00
    const days = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"]
    const shortDays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"]

    // We are fixing the view to the current week for simplicity
    const today = new Date()
    const currentDayOfWeek = today.getDay()
    const startOfWeek = new Date(today)
    startOfWeek.setDate(today.getDate() - currentDayOfWeek)

    const weekDates = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(startOfWeek)
        d.setDate(startOfWeek.getDate() + i)
        return d
    })

    const form = useForm<AppointmentFormValues>({
        resolver: zodResolver(appointmentSchema),
        defaultValues: {
            patient_id: "",
            datetime: "",
            duration: 1,
            status: "scheduled",
            notes: "duration:1", // Storing duration in notes since it's not in DB
        },
    })

    const fetchDependencies = async () => {
        if (!clinicId) return
        setLoading(true)
        try {
            const [patientsRes, apptsRes] = await Promise.all([
                supabase.from('patients').select('id, name').eq('clinic_id', clinicId),
                supabase.from('appointments').select('*, patients(name)').eq('clinic_id', clinicId)
            ])

            if (patientsRes.error) throw patientsRes.error
            if (apptsRes.error) throw apptsRes.error

            setPatients(patientsRes.data || [])
            setAppointments(apptsRes.data || [])
        } catch (err: any) {
            toast.error("Erro ao carregar agenda: " + err.message)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchDependencies()
    }, [clinicId])

    const onSubmit = async (values: AppointmentFormValues) => {
        if (!clinicId || !user) return
        try {
            // Encode duration in notes for UI rendering purposes
            const finalNotes = `duration:${values.duration}|${values.notes || ''}`

            const { data, error } = await supabase
                .from('appointments')
                .insert([{
                    clinic_id: clinicId,
                    patient_id: values.patient_id,
                    dentist_id: user.id,
                    datetime: new Date(values.datetime).toISOString(),
                    status: values.status,
                    notes: finalNotes
                }])
                .select('*, patients(name)')
                .single()

            if (error) throw error

            toast.success("Agendamento criado com sucesso!")
            setOpen(false)
            form.reset()
            setAppointments(prev => [...prev, data])
        } catch (err: any) {
            toast.error("Erro ao agendar: " + err.message)
        }
    }

    const handleUpdateStatus = async (status: string) => {
        if (!selectedAppt) return
        setUpdatingStatus(true)
        try {
            const { error } = await supabase
                .from('appointments')
                .update({ status })
                .eq('id', selectedAppt.id)

            if (error) throw error

            toast.success(`Status da consulta atualizado!`)
            setAppointments(prev => prev.map(a => a.id === selectedAppt.id ? { ...a, status } : a))
            setSelectedAppt({ ...selectedAppt, status })
        } catch (err: any) {
            toast.error("Erro ao atualizar status: " + err.message)
        } finally {
            setUpdatingStatus(false)
        }
    }

    const getStatusColor = (status: string) => {
        switch (status) {
            case "scheduled": return "border-l-4 border-l-blue-500 bg-blue-50"
            case "confirmed": return "border-l-4 border-l-green-500 bg-green-50"
            case "done": return "border-l-4 border-l-gray-500 bg-gray-50 opacity-75"
            case "canceled": return "border-l-4 border-l-red-500 bg-red-50 opacity-50"
            default: return "border-l-4 border-l-gray-500 bg-gray-50"
        }
    }

    return (
        <div className="flex-1 space-y-4 p-8 pt-6 h-[calc(100vh-4rem)] flex flex-col">
            <div className="flex items-center justify-between space-y-2 mb-6">
                <div>
                    <h2 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-primary to-blue-500 bg-clip-text text-transparent">Agenda</h2>
                    <p className="text-muted-foreground mt-1 text-lg">Visualize e gerencie seus atendimentos semanais.</p>
                </div>
                <div className="flex items-center space-x-2 w-full sm:w-auto overflow-x-auto pb-2 sm:pb-0">
                    <Button variant="outline" size="icon" className="shadow-sm">
                        <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <span className="font-semibold text-sm w-40 text-center bg-background/50 backdrop-blur-sm py-2 rounded-md border">
                        {weekDates[0].toLocaleDateString('pt-BR')} - {weekDates[6].toLocaleDateString('pt-BR')}
                    </span>
                    <Button variant="outline" size="icon" className="shadow-sm">
                        <ChevronRight className="h-4 w-4" />
                    </Button>

                    <Dialog open={open} onOpenChange={setOpen}>
                        <DialogTrigger asChild>
                            <Button className="ml-2 sm:ml-4 glass shadow-lg transition-all hover:scale-105 hover:bg-primary/90 text-primary-foreground">
                                <Plus className="h-4 w-4 mr-2" /> Novo Agendamento
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-[425px]">
                            <DialogHeader>
                                <DialogTitle>Novo Agendamento</DialogTitle>
                                <DialogDescription>
                                    Marque uma consulta para um paciente existente.
                                </DialogDescription>
                            </DialogHeader>
                            <Form {...form}>
                                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                                    <FormField
                                        control={form.control}
                                        name="patient_id"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Paciente</FormLabel>
                                                <Select onValueChange={field.onChange} defaultValue={field.value}>
                                                    <FormControl>
                                                        <SelectTrigger>
                                                            <SelectValue placeholder="Selecione um paciente..." />
                                                        </SelectTrigger>
                                                    </FormControl>
                                                    <SelectContent>
                                                        {patients.map(p => (
                                                            <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                                                        ))}
                                                        {patients.length === 0 && (
                                                            <SelectItem value="none" disabled>Nenhum paciente cadastrado</SelectItem>
                                                        )}
                                                    </SelectContent>
                                                </Select>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />

                                    <FormField
                                        control={form.control}
                                        name="datetime"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Data e Hora</FormLabel>
                                                <FormControl>
                                                    <Input type="datetime-local" {...field} />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />

                                    <FormField
                                        control={form.control}
                                        name="duration"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Duração Estimada (Horas)</FormLabel>
                                                <FormControl>
                                                    <Input type="number" min={1} max={8} {...field} onChange={e => field.onChange(parseInt(e.target.value))} />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />

                                    <FormField
                                        control={form.control}
                                        name="notes"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Observações</FormLabel>
                                                <FormControl>
                                                    <Input placeholder="Qual o procedimento?" {...field} />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />

                                    <div className="flex justify-end pt-4 flex-col sm:flex-row gap-2">
                                        <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => setOpen(false)}>
                                            Cancelar
                                        </Button>
                                        <Button type="submit" className="w-full sm:w-auto" disabled={form.formState.isSubmitting}>
                                            {form.formState.isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                            Agendar
                                        </Button>
                                    </div>
                                </form>
                            </Form>
                        </DialogContent>
                    </Dialog>

                </div>
            </div>

            <Card className="flex-1 overflow-hidden flex flex-col glass-card shadow-md border-t-4 border-t-primary">
                <CardContent className="flex-1 p-0 overflow-auto">
                    {loading ? (
                        <div className="flex h-full items-center justify-center">
                            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                        </div>
                    ) : (
                        <div className="min-w-[800px] h-full flex flex-col">
                            {/* Header */}
                            <div className="flex border-b sticky top-0 bg-background z-10">
                                <div className="w-20 shrink-0 border-r p-3" />
                                {shortDays.map((day, idx) => (
                                    <div key={day} className="flex-1 p-3 text-center border-r font-semibold flex flex-col">
                                        <span>{day}</span>
                                        <span className="text-xs text-muted-foreground">{weekDates[idx].getDate()}</span>
                                    </div>
                                ))}
                            </div>

                            {/* Body */}
                            <div className="flex-1 flex flex-col">
                                {hours.map(hour => (
                                    <div key={hour} className="flex border-b min-h-[80px]">
                                        <div className="w-20 shrink-0 border-r p-3 text-right text-sm text-muted-foreground">
                                            {hour}:00
                                        </div>
                                        {weekDates.map((date, dayIdx) => {
                                            // Find appointments matching this date and hour
                                            const appt = appointments.find(a => {
                                                const apptDate = new Date(a.datetime)
                                                return apptDate.getDate() === date.getDate() &&
                                                    apptDate.getMonth() === date.getMonth() &&
                                                    apptDate.getFullYear() === date.getFullYear() &&
                                                    apptDate.getHours() === hour
                                            })

                                            let duration = 1
                                            let title = ""
                                            if (appt) {
                                                title = appt.patients?.name || 'Agendamento'
                                                if (appt.notes?.startsWith('duration:')) {
                                                    duration = parseInt(appt.notes.split('|')[0].replace('duration:', '')) || 1
                                                }
                                            }

                                            return (
                                                <div key={`${dayIdx}-${hour}`} className="flex-1 border-r relative p-1 group">
                                                    <div className="absolute inset-0 opacity-0 group-hover:opacity-100 bg-muted/30 transition-opacity cursor-pointer flex items-center justify-center">
                                                        <Plus className="h-4 w-4 text-muted-foreground" />
                                                    </div>

                                                    {appt && (
                                                        <div
                                                            className={`relative z-10 p-2 text-xs rounded-sm shadow-sm cursor-pointer hover:shadow-md transition-shadow ${getStatusColor(appt.status)}`}
                                                            style={{ height: `calc(${duration * 100}% - 8px)` }}
                                                            title={title}
                                                            onClick={() => setSelectedAppt(appt)}
                                                        >
                                                            <p className="font-semibold truncate">{title}</p>
                                                            <p className="text-muted-foreground mt-1 text-[10px] truncate">{hour}:00 - {hour + duration}:00</p>
                                                            <p className="text-[10px] mt-1 capitalize font-medium">{
                                                                appt.status === 'scheduled' ? 'Agendado' :
                                                                    appt.status === 'confirmed' ? 'Confirmado' :
                                                                        appt.status === 'done' ? 'Concluído' : 'Cancelado'
                                                            }</p>
                                                        </div>
                                                    )}
                                                </div>
                                            )
                                        })}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* View/Edit Appointment Dialog */}
            <Dialog open={!!selectedAppt} onOpenChange={(val) => !val && setSelectedAppt(null)}>
                <DialogContent className="sm:max-w-[425px]">
                    <DialogHeader>
                        <DialogTitle>Detalhes do Agendamento</DialogTitle>
                        <DialogDescription>
                            Visualize ou altere o status desta consulta.
                        </DialogDescription>
                    </DialogHeader>
                    {selectedAppt && (
                        <div className="space-y-4 pt-2">
                            <div>
                                <h4 className="text-sm font-medium text-muted-foreground">Paciente</h4>
                                <p className="text-lg font-semibold">{selectedAppt.patients?.name || 'Desconhecido'}</p>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <h4 className="text-sm font-medium text-muted-foreground">Data e Hora</h4>
                                    <p className="font-medium">{new Date(selectedAppt.datetime).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</p>
                                </div>
                                <div>
                                    <h4 className="text-sm font-medium text-muted-foreground">Status Atual</h4>
                                    <p className="capitalize font-medium text-primary">{
                                        selectedAppt.status === 'scheduled' ? 'Agendado' :
                                            selectedAppt.status === 'confirmed' ? 'Confirmado' :
                                                selectedAppt.status === 'done' ? 'Concluído' : 'Cancelado'
                                    }</p>
                                </div>
                            </div>

                            {selectedAppt.notes && (
                                <div>
                                    <h4 className="text-sm font-medium text-muted-foreground">Observações</h4>
                                    <p className="text-sm bg-muted/50 border p-3 rounded-md mt-1">
                                        {selectedAppt.notes.includes('|') ? selectedAppt.notes.split('|')[1] || 'Sem observações' : selectedAppt.notes}
                                    </p>
                                </div>
                            )}

                            <div className="pt-4 flex flex-col gap-3 border-t mt-2">
                                <h4 className="text-sm font-medium">Alterar Status:</h4>
                                <div className="grid grid-cols-2 gap-2">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        disabled={updatingStatus || selectedAppt.status === 'confirmed'}
                                        onClick={() => handleUpdateStatus('confirmed')}
                                        className="border-green-200 hover:bg-green-50 hover:text-green-600 hover:border-green-300 transition-colors"
                                    >Confirmar</Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        disabled={updatingStatus || selectedAppt.status === 'done'}
                                        onClick={() => handleUpdateStatus('done')}
                                        className="hover:bg-gray-100 transition-colors"
                                    >Concluir</Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        disabled={updatingStatus || selectedAppt.status === 'canceled'}
                                        onClick={() => handleUpdateStatus('canceled')}
                                        className="border-red-200 hover:bg-red-50 hover:text-red-600 hover:border-red-300 transition-colors"
                                    >Cancelar</Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        disabled={updatingStatus || selectedAppt.status === 'scheduled'}
                                        onClick={() => handleUpdateStatus('scheduled')}
                                        className="border-blue-200 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-300 transition-colors"
                                    >Agendado</Button>
                                </div>
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    )
}
