"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import * as z from "zod"

import { Button } from "@/components/ui/button"
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { supabase } from "@/lib/supabase"
import { useAuthStore } from "@/store/useAuthStore"
import Link from "next/link"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

const formSchema = z.object({
    clinicName: z.string().min(2, { message: "O nome da clínica deve ter pelo menos 2 caracteres." }),
    adminName: z.string().min(2, { message: "O seu nome deve ter pelo menos 2 caracteres." }),
    email: z.string().email({ message: "E-mail inválido." }),
    password: z.string().min(6, { message: "A senha deve ter pelo menos 6 caracteres." }),
    plan: z.enum(["basic", "pro", "ultra"])
})

export function RegisterForm() {
    const router = useRouter()
    const { setUser, setClinicId } = useAuthStore()
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState("")

    const form = useForm<z.infer<typeof formSchema>>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            clinicName: "",
            adminName: "",
            email: "",
            password: "",
            plan: "basic",
        },
    })

    async function onSubmit(values: z.infer<typeof formSchema>) {
        setLoading(true)
        setError("")

        try {
            // 1. Register User in Supabase Auth
            const { data: authData, error: authError } = await supabase.auth.signUp({
                email: values.email,
                password: values.password,
            })

            if (authError) throw authError
            if (!authData.user) throw new Error("Erro ao criar usuário.")

            // 2. Create Clinic
            const { data: clinicData, error: clinicError } = await supabase
                .from('clinics')
                .insert({
                    name: values.clinicName,
                    plan: values.plan,
                })
                .select()
                .single()

            if (clinicError) throw clinicError

            // 3. Create Admin User Profile
            const { error: userError } = await supabase
                .from('users')
                .insert({
                    id: authData.user.id,
                    clinic_id: clinicData.id,
                    name: values.adminName,
                    email: values.email,
                    role: 'admin',
                })

            if (userError) throw userError

            // Authenticate in Store
            setUser(authData.user)
            setClinicId(clinicData.id)

            router.push("/dashboard")
        } catch (err: any) {
            console.error("Signup error:", err);
            if (err.status === 429 || err.message?.includes("rate limit")) {
                setError("Muitas tentativas de cadastro. Por favor, aguarde alguns minutos e tente novamente.");
            } else {
                setError(err.message || "Falha ao registrar.");
            }
        } finally {
            setLoading(false)
        }
    }

    return (
        <Card className="mx-auto w-full max-w-md">
            <CardHeader>
                <CardTitle className="text-2xl">Cadastrar Clínica</CardTitle>
                <CardDescription>
                    Crie sua conta para começar a gerenciar sua clínica odontológica.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                        <FormField
                            control={form.control}
                            name="clinicName"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Nome da Clínica</FormLabel>
                                    <FormControl>
                                        <Input placeholder="Sorriso Saudável" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="adminName"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Seu Nome (Administrador)</FormLabel>
                                    <FormControl>
                                        <Input placeholder="Dr. João Silva" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="email"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>E-mail</FormLabel>
                                    <FormControl>
                                        <Input placeholder="joao@clinica.com" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="password"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Senha</FormLabel>
                                    <FormControl>
                                        <Input type="password" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="plan"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Plano</FormLabel>
                                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                                        <FormControl>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Selecione um plano" />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            <SelectItem value="basic">Basic (Agenda, Cadastros, Financeiro)</SelectItem>
                                            <SelectItem value="pro">Pro (+ Odontograma, Relatórios, Dashboard)</SelectItem>
                                            <SelectItem value="ultra">Ultra (+ Multi Unidade, IA, BI)</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        {error && <div className="text-sm text-destructive">{error}</div>}

                        <Button type="submit" className="w-full" disabled={loading}>
                            {loading ? "Registrando..." : "Cadastrar e Entrar"}
                        </Button>
                    </form>
                </Form>
                <div className="mt-4 text-center text-sm">
                    Já possui uma conta?{" "}
                    <Link href="/login" className="underline">
                        Entrar
                    </Link>
                </div>
            </CardContent>
        </Card>
    )
}
