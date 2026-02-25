"use client"

import { useState, useEffect } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import { Mic, Save, Loader2 } from "lucide-react"

import { supabase } from "@/lib/supabase"
import { useAuthStore } from "@/store/useAuthStore"
import { toast } from "sonner"

const recordSchema = z.object({
    patient_id: z.string().min(1, "Selecione o paciente"),
    mainComplaint: z.string().min(5, "Queixa principal é obrigatória"),
    notes: z.string().optional(),
    procedure: z.string().min(2, "Procedimento é obrigatório"),
    value: z.number().min(0, "Valor inválido"),
    paymentMethod: z.string().min(1, "Selecione a forma de pagamento"),
})

export function FastRecordForm() {
    const { clinicId, user } = useAuthStore()
    const [loading, setLoading] = useState(false)
    const [recording, setRecording] = useState(false)
    const [patients, setPatients] = useState<{ id: string; name: string }[]>([])
    const [fetchingPatients, setFetchingPatients] = useState(true)

    const form = useForm<z.infer<typeof recordSchema>>({
        resolver: zodResolver(recordSchema),
        defaultValues: {
            patient_id: "",
            mainComplaint: "",
            notes: "",
            procedure: "",
            value: 0,
            paymentMethod: "Dinheiro",
        },
    })

    useEffect(() => {
        const fetchPatients = async () => {
            if (!clinicId) return
            try {
                const { data, error } = await supabase
                    .from('patients')
                    .select('id, name')
                    .eq('clinic_id', clinicId)

                if (error) throw error
                setPatients(data || [])
            } catch (err: any) {
                toast.error("Erro ao carregar pacientes: " + err.message)
            } finally {
                setFetchingPatients(false)
            }
        }
        fetchPatients()
    }, [clinicId])

    async function onSubmit(values: z.infer<typeof recordSchema>) {
        if (!clinicId || !user) return
        setLoading(true)

        try {
            // Include mainComplaint at the beginning of notes
            const finalNotes = `Queixa: ${values.mainComplaint}\n\n${values.notes || ''}`

            // 1. Insert Treatment
            const { error: treatmentError } = await supabase
                .from('treatments')
                .insert([{
                    clinic_id: clinicId,
                    patient_id: values.patient_id,
                    dentist_id: user.id,
                    procedure_type: values.procedure,
                    value: values.value,
                    notes: finalNotes,
                    status: 'completed'
                }])

            if (treatmentError) throw treatmentError

            // 2. Insert Payment (if value > 0)
            if (values.value > 0) {
                const { error: paymentError } = await supabase
                    .from('payments')
                    .insert([{
                        clinic_id: clinicId,
                        patient_id: values.patient_id,
                        amount: values.value,
                        payment_method: values.paymentMethod,
                        status: 'paid',
                        installments: 1
                    }])

                if (paymentError) throw paymentError
            }

            toast.success("Prontuário salvo com sucesso!")
            form.reset()
        } catch (err: any) {
            toast.error("Erro ao salvar prontuário: " + err.message)
        } finally {
            setLoading(false)
        }
    }

    const handleVoiceTranscription = () => {
        // Placeholder for actual Web Speech API or Whisper
        setRecording(!recording)
        if (!recording) {
            setTimeout(() => {
                form.setValue("notes", (form.getValues("notes") || "") + " [Transcrição de voz simulada: Paciente relatou sensibilidade ao frio no dente 36]")
                setRecording(false)
            }, 2000)
        }
    }

    return (
        <Card className="w-full max-w-2xl mx-auto border-t-4 border-t-primary glass-card shadow-xl mt-4">
            <CardHeader className="bg-gradient-to-r from-primary/10 to-transparent border-b pb-6">
                <CardTitle className="text-3xl flex items-center gap-3 font-extrabold text-foreground">
                    <div className="bg-primary p-2 rounded-lg shadow-sm text-primary-foreground">
                        <Save className="h-6 w-6" />
                    </div>
                    Prontuário Rápido
                </CardTitle>
                <CardDescription className="text-[16px] mt-2">
                    Registre rapidamente o atendimento e o faturamento da sessão autal.
                </CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                        <FormField
                            control={form.control}
                            name="patient_id"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel className="text-base font-semibold">Paciente</FormLabel>
                                    <Select onValueChange={field.onChange} defaultValue={field.value} disabled={fetchingPatients}>
                                        <FormControl>
                                            <SelectTrigger className="bg-background/50 h-12">
                                                <SelectValue placeholder={fetchingPatients ? "Carregando pacientes..." : "Selecione um paciente na lista"} />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            {patients.map(p => (
                                                <SelectItem key={p.id} value={p.id} className="text-base">{p.name}</SelectItem>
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
                            name="mainComplaint"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel className="text-base font-semibold">Queixa Principal</FormLabel>
                                    <FormControl>
                                        <Input placeholder="Ex: Dor ao mastigar, Revisão de rotina..." className="h-12 bg-background/50" {...field} />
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
                                    <div className="flex justify-between items-center mb-2">
                                        <FormLabel className="text-base font-semibold">Anotações Clínicas</FormLabel>
                                    </div>
                                    <div className="relative">
                                        <FormControl>
                                            <Textarea
                                                placeholder="Detalhes clínicos do exame..."
                                                className="min-h-[120px] bg-background/50 pb-12 resize-none"
                                                {...field}
                                            />
                                        </FormControl>
                                        <Button
                                            type="button"
                                            variant="secondary"
                                            size="sm"
                                            onClick={handleVoiceTranscription}
                                            className={`absolute bottom-3 right-3 shadow-sm transition-all ${recording ? "bg-red-500 hover:bg-red-600 text-white animate-pulse" : "bg-primary/10 hover:bg-primary/20 text-primary"}`}
                                        >
                                            <Mic className={`h-4 w-4 mr-2 ${recording ? "" : "text-primary"}`} />
                                            {recording ? "Gravando..." : "Gravar Voz"}
                                        </Button>
                                    </div>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2 border-t mt-6">
                            <FormField
                                control={form.control}
                                name="procedure"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="font-semibold">Procedimento</FormLabel>
                                        <FormControl>
                                            <Input placeholder="Ex: Restauração" className="bg-background/50" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <FormField
                                control={form.control}
                                name="value"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="font-semibold">Valor (R$)</FormLabel>
                                        <FormControl>
                                            <Input type="number" step="0.01" min="0" className="bg-background/50" {...field} onChange={e => field.onChange(parseFloat(e.target.value))} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <FormField
                                control={form.control}
                                name="paymentMethod"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="font-semibold">Pagamento</FormLabel>
                                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                                            <FormControl>
                                                <SelectTrigger className="bg-background/50">
                                                    <SelectValue placeholder="Selecione" />
                                                </SelectTrigger>
                                            </FormControl>
                                            <SelectContent>
                                                <SelectItem value="PIX">PIX</SelectItem>
                                                <SelectItem value="Cartão de Crédito">Cartão de Crédito</SelectItem>
                                                <SelectItem value="Cartão de Débito">Cartão de Débito</SelectItem>
                                                <SelectItem value="Dinheiro">Dinheiro</SelectItem>
                                            </SelectContent>
                                        </Select>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </div>

                        <Button type="submit" size="lg" className="w-full text-lg h-14 mt-4 glass shadow-lg hover:scale-[1.02] transition-all hover:bg-primary/90 text-primary-foreground font-bold" disabled={loading || fetchingPatients}>
                            {loading ? <Loader2 className="mr-2 h-6 w-6 animate-spin" /> : <Save className="mr-2 h-6 w-6" />}
                            {loading ? "Salvando..." : "Finalizar e Salvar Prontuário"}
                        </Button>
                    </form>
                </Form>
            </CardContent>
        </Card>
    )
}
