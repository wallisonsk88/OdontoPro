"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useAuthStore } from "@/store/useAuthStore"
import { supabase } from "@/lib/supabase"
import { Save, Loader2 } from "lucide-react"
import { toast } from "sonner"

// Upper arch (18-11, 21-28)
const upperTeeth = [
    "18", "17", "16", "15", "14", "13", "12", "11",
    "21", "22", "23", "24", "25", "26", "27", "28"
]

// Lower arch (48-41, 31-38)
const lowerTeeth = [
    "48", "47", "46", "45", "44", "43", "42", "41",
    "31", "32", "33", "34", "35", "36", "37", "38"
]

type Surface = "top" | "bottom" | "left" | "right" | "center"
type Status = "healthy" | "decay" | "restored" | "extracted"

interface ToothState {
    id: string
    surfaces: Record<Surface, Status>
}

export function Odontogram() {
    const { clinicId } = useAuthStore()
    const [selectedPatient, setSelectedPatient] = useState<string>("")
    const [patients, setPatients] = useState<{ id: string; name: string }[]>([])
    const [loadingPatients, setLoadingPatients] = useState(true)

    const [selectedTooth, setSelectedTooth] = useState<string | null>(null)
    const [selectedSurface, setSelectedSurface] = useState<Surface | null>(null)
    const [teethState, setTeethState] = useState<Record<string, ToothState>>({})
    const [saving, setSaving] = useState(false)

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
                setLoadingPatients(false)
            }
        }
        fetchPatients()
    }, [clinicId])

    useEffect(() => {
        if (selectedPatient) {
            const savedState = localStorage.getItem(`odontogram_${selectedPatient}`)
            if (savedState) {
                setTeethState(JSON.parse(savedState))
            } else {
                setTeethState({})
            }
            setSelectedTooth(null)
            setSelectedSurface(null)
        } else {
            setTeethState({})
        }
    }, [selectedPatient])

    const handleSave = () => {
        if (!selectedPatient) {
            toast.error("Selecione um paciente primeiro.")
            return
        }
        setSaving(true)
        setTimeout(() => {
            localStorage.setItem(`odontogram_${selectedPatient}`, JSON.stringify(teethState))
            toast.success("Odontograma salvo na sessão com sucesso!")
            setSaving(false)
        }, 500)
    }

    const handleToothClick = (tooth: string, surface: Surface) => {
        setSelectedTooth(tooth)
        setSelectedSurface(surface)
    }

    const setStatus = (status: Status) => {
        if (!selectedPatient) {
            toast.error("Selecione um paciente para registrar.")
            return
        }
        if (!selectedTooth || !selectedSurface) return

        setTeethState(prev => {
            const current = prev[selectedTooth] || {
                id: selectedTooth,
                surfaces: { top: "healthy", bottom: "healthy", left: "healthy", right: "healthy", center: "healthy" }
            }

            return {
                ...prev,
                [selectedTooth]: {
                    ...current,
                    surfaces: {
                        ...current.surfaces,
                        [selectedSurface]: status
                    }
                }
            }
        })
    }

    const renderTooth = (id: string, isUpper: boolean) => {
        const state = teethState[id]?.surfaces || {
            top: "healthy", bottom: "healthy", left: "healthy", right: "healthy", center: "healthy"
        }

        const getColor = (status: Status) => {
            switch (status) {
                case "decay": return "bg-red-500"
                case "restored": return "bg-blue-500"
                case "extracted": return "bg-gray-800"
                default: return "bg-white border-gray-300"
            }
        }

        const isSelected = (surface: Surface) =>
            selectedTooth === id && selectedSurface === surface ? "ring-2 ring-primary ring-offset-1 z-10" : ""

        return (
            <div key={id} className="flex flex-col items-center gap-1">
                <span className="text-xs font-medium text-muted-foreground">{id}</span>
                <div className="relative w-10 h-10 border rounded-sm overflow-hidden bg-gray-100 flex flex-col cursor-pointer transition-transform hover:scale-110">
                    {/* Top */}
                    <div
                        className={`absolute top-0 left-1 right-1 h-[25%] border-b border-gray-300 ${getColor(state.top)} ${isSelected('top')}`}
                        onClick={() => handleToothClick(id, "top")}
                    />
                    {/* Bottom */}
                    <div
                        className={`absolute bottom-0 left-1 right-1 h-[25%] border-t border-gray-300 ${getColor(state.bottom)} ${isSelected('bottom')}`}
                        onClick={() => handleToothClick(id, "bottom")}
                    />
                    {/* Left */}
                    <div
                        className={`absolute top-0 bottom-0 left-0 w-[25%] border-r border-gray-300 ${getColor(state.left)} ${isSelected('left')}`}
                        onClick={() => handleToothClick(id, "left")}
                    />
                    {/* Right */}
                    <div
                        className={`absolute top-0 bottom-0 right-0 w-[25%] border-l border-gray-300 ${getColor(state.right)} ${isSelected('right')}`}
                        onClick={() => handleToothClick(id, "right")}
                    />
                    {/* Center */}
                    <div
                        className={`absolute top-[25%] bottom-[25%] left-[25%] right-[25%] border border-gray-300 ${getColor(state.center)} ${isSelected('center')}`}
                        onClick={() => handleToothClick(id, "center")}
                    />
                </div>
            </div>
        )
    }

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="col-span-1 lg:col-span-3 mb-2 glass-card shadow-md border-t-4 border-t-primary">
                <CardContent className="pt-6">
                    <div className="flex flex-col sm:flex-row items-end gap-4">
                        <div className="flex-1 w-full">
                            <label className="text-sm font-medium mb-2 block">Selecione o Paciente</label>
                            <Select value={selectedPatient} onValueChange={setSelectedPatient} disabled={loadingPatients}>
                                <SelectTrigger className="bg-background/50 backdrop-blur-sm">
                                    <SelectValue placeholder={loadingPatients ? "Carregando..." : "Selecione um paciente"} />
                                </SelectTrigger>
                                <SelectContent>
                                    {patients.map(p => (
                                        <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                                    ))}
                                    {patients.length === 0 && (
                                        <SelectItem value="none" disabled>Nenhum paciente cadastrado</SelectItem>
                                    )}
                                </SelectContent>
                            </Select>
                        </div>
                        <Button onClick={handleSave} disabled={!selectedPatient || saving} className="w-full sm:w-auto glass hover:bg-primary/90 hover:scale-105 transition-all text-primary-foreground shadow-lg">
                            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                            Salvar Odontograma
                        </Button>
                    </div>
                </CardContent>
            </Card>

            <Card className="col-span-1 lg:col-span-2 glass-card shadow-sm">
                <CardHeader>
                    <CardTitle>Odontograma Adulto</CardTitle>
                    <CardDescription>Clique na superfície do dente para preencher o histórico.</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className={`flex flex-col gap-10 items-center justify-center p-6 bg-background/50 border rounded-xl overflow-x-auto transition-opacity shadow-inner ${!selectedPatient ? 'opacity-50 pointer-events-none' : ''}`}>

                        {/* Upper Arch */}
                        <div className="flex gap-2">
                            <div className="flex gap-1 pr-4 border-r-2 border-primary/20">
                                {upperTeeth.slice(0, 8).map(t => renderTooth(t, true))}
                            </div>
                            <div className="flex gap-1 pl-4">
                                {upperTeeth.slice(8, 16).map(t => renderTooth(t, true))}
                            </div>
                        </div>

                        {/* Lower Arch */}
                        <div className="flex gap-2">
                            <div className="flex gap-1 pr-4 border-r-2 border-primary/20">
                                {lowerTeeth.slice(0, 8).map(t => renderTooth(t, false))}
                            </div>
                            <div className="flex gap-1 pl-4">
                                {lowerTeeth.slice(8, 16).map(t => renderTooth(t, false))}
                            </div>
                        </div>

                    </div>
                </CardContent>
            </Card>

            <Card className="col-span-1 border-t-4 border-t-primary glass-card shadow-sm">
                <CardHeader>
                    <CardTitle>Painel do Dente</CardTitle>
                    <CardDescription>Ações para a superfície selecionada.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    <div className="bg-muted p-4 rounded-lg flex items-center justify-between">
                        <div>
                            <p className="text-sm text-muted-foreground">Dente Selecionado</p>
                            <p className="text-2xl font-bold">{selectedTooth || "--"}</p>
                        </div>
                        <div>
                            <p className="text-sm text-muted-foreground text-right">Superfície</p>
                            <p className="text-lg font-medium capitalize text-right">{selectedSurface || "--"}</p>
                        </div>
                    </div>

                    <div className="space-y-3">
                        <h4 className="font-medium text-sm">Registrar Status:</h4>
                        <div className="grid grid-cols-2 gap-2">
                            <Button
                                variant="outline"
                                className="justify-start border-red-200 hover:bg-red-50 hover:text-red-600"
                                onClick={() => setStatus("decay")}
                                disabled={!selectedTooth || !selectedPatient}
                            >
                                <div className="w-3 h-3 rounded-full bg-red-500 mr-2" />
                                Cárie
                            </Button>
                            <Button
                                variant="outline"
                                className="justify-start border-blue-200 hover:bg-blue-50 hover:text-blue-600"
                                onClick={() => setStatus("restored")}
                                disabled={!selectedTooth || !selectedPatient}
                            >
                                <div className="w-3 h-3 rounded-full bg-blue-500 mr-2" />
                                Restaurado
                            </Button>
                            <Button
                                variant="outline"
                                className="justify-start hover:bg-gray-100"
                                onClick={() => setStatus("extracted")}
                                disabled={!selectedTooth || !selectedPatient}
                            >
                                <div className="w-3 h-3 rounded-full bg-gray-800 mr-2" />
                                Extraído
                            </Button>
                            <Button
                                variant="outline"
                                className="justify-start"
                                onClick={() => setStatus("healthy")}
                                disabled={!selectedTooth || !selectedPatient}
                            >
                                <div className="w-3 h-3 rounded-full bg-white border border-gray-300 mr-2" />
                                Saudável
                            </Button>
                        </div>
                    </div>

                    <div className="pt-4 border-t">
                        <h4 className="font-medium text-sm mb-3">Histórico Recente (Dente {selectedTooth || "--"}):</h4>
                        {selectedTooth ? (
                            <ul className="space-y-2 text-sm">
                                <li className="flex justify-between items-center text-muted-foreground">
                                    <span>Hoje</span>
                                    <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100">Atualizado</Badge>
                                </li>
                            </ul>
                        ) : (
                            <p className="text-sm text-muted-foreground italic">Selecione um dente para ver o histórico</p>
                        )}
                    </div>
                </CardContent>
            </Card>
        </div>
    )
}
