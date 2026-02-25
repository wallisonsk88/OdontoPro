import { Odontogram } from "@/components/dashboard/odontogram"

export default function OdontogramPage() {
    return (
        <div className="flex-1 space-y-4 p-8 pt-6">
            <div className="flex items-center justify-between space-y-2 mb-4">
                <h2 className="text-3xl font-bold tracking-tight">Odontograma Interativo</h2>
            </div>
            <Odontogram />
        </div>
    )
}
