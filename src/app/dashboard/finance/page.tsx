"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { DollarSign, Download, Filter, Plus, ArrowUpRight, ArrowDownRight, Loader2 } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuthStore } from "@/store/useAuthStore"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import * as z from "zod"
import { toast } from "sonner"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

const paymentSchema = z.object({
    patient_id: z.string().min(1, "Selecione um paciente."),
    amount: z.number().min(0.01, "Valor inválido."),
    payment_method: z.string().min(1, "Método obrigatório."),
    status: z.enum(["pending", "paid", "canceled"]),
})

type PaymentFormValues = z.infer<typeof paymentSchema>

export default function FinancePage() {
    const { clinicId } = useAuthStore()
    const [transactions, setTransactions] = useState<any[]>([])
    const [patients, setPatients] = useState<{ id: string; name: string }[]>([])
    const [loading, setLoading] = useState(true)
    const [open, setOpen] = useState(false)
    const [search, setSearch] = useState("")

    const form = useForm<PaymentFormValues>({
        resolver: zodResolver(paymentSchema),
        defaultValues: {
            patient_id: "",
            amount: 0,
            payment_method: "PIX",
            status: "paid",
        },
    })

    const fetchDependencies = async () => {
        if (!clinicId) return
        setLoading(true)
        try {
            const [patientsRes, paymentsRes] = await Promise.all([
                supabase.from('patients').select('id, name').eq('clinic_id', clinicId),
                supabase.from('payments').select('*, patients(name)').eq('clinic_id', clinicId).order('created_at', { ascending: false })
            ])

            if (patientsRes.error) throw patientsRes.error
            if (paymentsRes.error) throw paymentsRes.error

            setPatients(patientsRes.data || [])
            setTransactions(paymentsRes.data || [])
        } catch (err: any) {
            toast.error("Erro ao carregar financeiro: " + err.message)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchDependencies()
    }, [clinicId])

    const onSubmit = async (values: PaymentFormValues) => {
        if (!clinicId) return
        try {
            const { data, error } = await supabase
                .from('payments')
                .insert([{
                    clinic_id: clinicId,
                    patient_id: values.patient_id,
                    amount: values.amount,
                    payment_method: values.payment_method,
                    status: values.status,
                    installments: 1
                }])
                .select('*, patients(name)')
                .single()

            if (error) throw error

            toast.success("Receita adicionada com sucesso!")
            setOpen(false)
            form.reset()
            setTransactions(prev => [data, ...prev])
        } catch (err: any) {
            toast.error("Erro ao salvar: " + err.message)
        }
    }

    const filteredTransactions = transactions.filter(t =>
        t.patients?.name?.toLowerCase().includes(search.toLowerCase()) ||
        t.payment_method?.toLowerCase().includes(search.toLowerCase())
    )

    const totalIncome = transactions.reduce((acc, curr) => acc + Number(curr.amount), 0)

    return (
        <div className="flex-1 space-y-4 p-8 pt-6">
            <div className="flex items-center justify-between space-y-2 mb-6">
                <div>
                    <h2 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-primary to-blue-500 bg-clip-text text-transparent">Financeiro</h2>
                    <p className="text-muted-foreground mt-1 text-lg">Gerencie as receitas e despesas da clínica.</p>
                </div>
                <div className="flex space-x-3">
                    <Button variant="outline" className="shadow-sm transition-all hover:scale-105">
                        <Download className="h-4 w-4 mr-2" />
                        Exportar
                    </Button>

                    <Dialog open={open} onOpenChange={setOpen}>
                        <DialogTrigger asChild>
                            <Button className="glass shadow-lg transition-all hover:scale-105 hover:bg-primary/90 text-primary-foreground">
                                <Plus className="h-4 w-4 mr-2" /> Nova Receita
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-[425px]">
                            <DialogHeader>
                                <DialogTitle>Nova Receita</DialogTitle>
                                <DialogDescription>
                                    Adicione um pagamento recebido de um paciente.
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
                                        name="amount"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Valor (R$)</FormLabel>
                                                <FormControl>
                                                    <Input type="number" step="0.01" min="0" {...field} onChange={e => field.onChange(parseFloat(e.target.value))} />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />

                                    <FormField
                                        control={form.control}
                                        name="payment_method"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Método de Pagamento</FormLabel>
                                                <Select onValueChange={field.onChange} defaultValue={field.value}>
                                                    <FormControl>
                                                        <SelectTrigger>
                                                            <SelectValue placeholder="Selecione..." />
                                                        </SelectTrigger>
                                                    </FormControl>
                                                    <SelectContent>
                                                        <SelectItem value="PIX">PIX</SelectItem>
                                                        <SelectItem value="Cartão de Crédito">Cartão de Crédito</SelectItem>
                                                        <SelectItem value="Cartão de Débito">Cartão de Débito</SelectItem>
                                                        <SelectItem value="Dinheiro">Dinheiro</SelectItem>
                                                        <SelectItem value="Boleto">Boleto</SelectItem>
                                                    </SelectContent>
                                                </Select>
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
                                            Salvar Pagamento
                                        </Button>
                                    </div>
                                </form>
                            </Form>
                        </DialogContent>
                    </Dialog>
                </div>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
                <Card className="glass-card hover:border-primary/50 transition-colors group">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Saldo Atual</CardTitle>
                        <div className="p-2 bg-primary/10 rounded-full group-hover:bg-primary/20 transition-colors">
                            <DollarSign className="h-5 w-5 text-primary" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-black text-foreground">R$ {totalIncome.toFixed(2).replace('.', ',')}</div>
                    </CardContent>
                </Card>
                <Card className="glass-card hover:border-green-500/50 transition-colors group">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Entradas (Mês)</CardTitle>
                        <div className="p-2 bg-green-500/10 rounded-full group-hover:bg-green-500/20 transition-colors">
                            <ArrowUpRight className="h-5 w-5 text-green-500" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-black text-green-600">R$ {totalIncome.toFixed(2).replace('.', ',')}</div>
                    </CardContent>
                </Card>
                <Card className="glass-card hover:border-destructive/50 transition-colors group">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Saídas (Mês)</CardTitle>
                        <div className="p-2 bg-destructive/10 rounded-full group-hover:bg-destructive/20 transition-colors">
                            <ArrowDownRight className="h-5 w-5 text-destructive" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-black text-destructive">R$ 0,00</div>
                    </CardContent>
                </Card>
            </div>

            <Card className="mt-6 glass-card shadow-md border-t-4 border-t-primary">
                <CardHeader>
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                        <div>
                            <CardTitle className="text-xl">Lançamentos Recentes</CardTitle>
                            <CardDescription>Fluxo de caixa consolidado.</CardDescription>
                        </div>
                        <div className="flex items-center space-x-2 w-full sm:w-auto">
                            <Input
                                placeholder="Buscar transação..."
                                className="w-full sm:w-[250px] bg-background/50 backdrop-blur-sm"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                            <Button variant="outline" size="icon"><Filter className="h-4 w-4" /></Button>
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                    {loading ? (
                        <div className="flex justify-center p-8">
                            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                        </div>
                    ) : (
                        <div className="rounded-md border">
                            <table className="w-full text-sm text-left">
                                <thead className="bg-muted/50 border-b">
                                    <tr>
                                        <th className="p-3 font-medium text-muted-foreground w-[120px]">Data</th>
                                        <th className="p-3 font-medium text-muted-foreground">Paciente</th>
                                        <th className="p-3 font-medium text-muted-foreground w-[150px]">Método</th>
                                        <th className="p-3 font-medium text-muted-foreground text-right w-[150px]">Valor</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredTransactions.map(t => (
                                        <tr key={t.id} className="border-b transition-colors hover:bg-muted/30">
                                            <td className="p-3 whitespace-nowrap">{new Date(t.created_at).toLocaleDateString()}</td>
                                            <td className="p-3 font-medium">{t.patients?.name || 'Desconhecido'}</td>
                                            <td className="p-3 text-muted-foreground">{t.payment_method}</td>
                                            <td className="p-3 text-right font-medium text-green-600">
                                                + R$ {Number(t.amount).toFixed(2).replace('.', ',')}
                                            </td>
                                        </tr>
                                    ))}
                                    {filteredTransactions.length === 0 && (
                                        <tr>
                                            <td colSpan={4} className="p-6 text-center text-muted-foreground">
                                                Nenhuma transação encontrada.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    )
}
