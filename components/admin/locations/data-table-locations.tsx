"use client"

import * as React from "react"
import { ColumnDef } from "@tanstack/react-table"
import {
    ChevronDown,
    Plus,
    RefreshCcw,
    MapPin,
    Trash2,
    Map,
    ChevronRight,
    Globe,
    Phone,
    Mail,
    ExternalLink,
    Compass,
    Layers,
    Navigation,
    Home,
    GripVertical,
    Building2
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { toast } from "sonner"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Switch } from "@/components/ui/switch"

import { createLocation, updateLocation, deleteLocation, getCoordinates, reorderLocations, setHeadquarters } from "@/app/lib/actions/location"
import { GenericDataTable } from "../shared/generic-data-table"

export type Location = {
    id: string;
    nameEL: string;
    nameEN: string | null;
    addressEL: string | null;
    addressEN: string | null;
    zip: string | null;
    cityEL: string | null;
    cityEN: string | null;
    countryEL: string | null;
    countryEN: string | null;
    email: string | null;
    phone: string | null;
    website: string | null;
    logo: string | null;
    latitude: number | null;
    longitude: number | null;
    order: number;
    published: boolean;
    isHeadquarters: boolean;
    createdAt: Date;
}

export function DataTableLocations({ data: initialData }: { data: Location[] }) {
    const [data, setData] = React.useState<Location[]>(initialData || [])

    const handleReorder = async (newData: Location[]) => {
        const previous = data
        setData(newData)   // optimistic: the list should follow the cursor
        try {
            await reorderLocations(newData.map(l => l.id))
            toast.success("Η σειρά ενημερώθηκε")
        } catch {
            setData(previous)
            toast.error("Αποτυχία αναδιάταξης")
        }
    }

    const handleSetHq = async (id: string) => {
        const previous = data
        // Only one seat: reflect that locally before the server confirms.
        setData(data.map(l => ({ ...l, isHeadquarters: l.id === id })))
        try {
            await setHeadquarters(id)
            toast.success("Ορίστηκε ως έδρα")
        } catch {
            setData(previous)
            toast.error("Αποτυχία ορισμού έδρας")
        }
    }
    const [isDialogOpen, setIsDialogOpen] = React.useState(false)
    const [editingLocation, setEditingLocation] = React.useState<Location | null>(null)
    const [isSaving, setIsSaving] = React.useState(false)
    const [isGeocoding, setIsGeocoding] = React.useState(false)
    const [geocodeQuery, setGeocodeQuery] = React.useState("")

    const [formData, setFormData] = React.useState({
        nameEL: "", nameEN: "", addressEL: "", addressEN: "", zip: "", cityEL: "", cityEN: "", countryEL: "", countryEN: "",
        email: "", phone: "", website: "", logo: "", latitude: "", longitude: "", order: "0", published: true
    })

    const openEdit = (location?: Location) => {
        if (location) {
            setEditingLocation(location)
            setFormData({
                nameEL: location.nameEL || "", nameEN: location.nameEN || "",
                addressEL: location.addressEL || "", addressEN: location.addressEN || "",
                zip: location.zip || "", cityEL: location.cityEL || "", cityEN: location.cityEN || "",
                countryEL: location.countryEL || "", countryEN: location.countryEN || "",
                email: location.email || "", phone: location.phone || "", website: location.website || "",
                logo: location.logo || "", latitude: location.latitude ? String(location.latitude) : "",
                longitude: location.longitude ? String(location.longitude) : "",
                order: String(location.order || 0), published: location.published ?? true,
            })
        } else {
            setEditingLocation(null)
            setFormData({
                nameEL: "", nameEN: "", addressEL: "", addressEN: "", zip: "", cityEL: "", cityEN: "", countryEL: "", countryEN: "",
                email: "", phone: "", website: "", logo: "", latitude: "", longitude: "", order: "0", published: true
            })
        }
        setIsDialogOpen(true)
    }

    const handleSave = async () => {
        setIsSaving(true)
        try {
            if (!formData.nameEL) throw new Error("Απαιτείται ελληνική ονομασία")
            if (editingLocation) {
                const res = await updateLocation(editingLocation.id, formData)
                setData(data.map(d => d.id === (res as any).id ? res as any : d))
                toast.success("Η τοποθεσία ενημερώθηκε")
            } else {
                const res = await createLocation(formData)
                setData([...data, res as any])
                toast.success("Το παράρτημα δημιουργήθηκε")
            }
            setIsDialogOpen(false)
        } catch (err: any) { toast.error(err.message) }
        finally { setIsSaving(false) }
    }

    React.useEffect(() => {
        const query = [formData.addressEL || formData.addressEN, formData.cityEL || formData.cityEN, formData.countryEL || formData.countryEN].filter(Boolean).join(", ")
        setGeocodeQuery(query)
    }, [formData.addressEL, formData.addressEN, formData.cityEL, formData.cityEN, formData.countryEL, formData.countryEN])

    const handleLogoUpload = async (file: File | null) => {
        if (!file) return
        const tid = toast.loading("Μεταφόρτωση λογοτύπου...")
        try {
            const form = new FormData(); form.append("file", file);
            const res = await fetch("/api/admin/articles/upload", { method: "POST", body: form })
            const d = await res.json()
            if (!res.ok) throw new Error(d.error)
            setFormData(prev => ({ ...prev, logo: d.url }))
            toast.success("Το λογότυπο αποθηκεύτηκε", { id: tid })
        } catch (error: any) { toast.error(error.message, { id: tid }) }
    }

    const handleGeocode = async () => {
        if (!geocodeQuery.trim()) return toast.error("Εισάγετε διεύθυνση για αναζήτηση")
        setIsGeocoding(true)
        const tid = toast.loading(`Αναζήτηση συντεταγμένων για "${geocodeQuery}"...`)
        try {
            const coords = await getCoordinates(geocodeQuery)
            if (coords) {
                setFormData(prev => ({ ...prev, latitude: String(coords.latitude), longitude: String(coords.longitude) }))
                toast.success("Οι συντεταγμένες βρέθηκαν", { id: tid })
            } else throw new Error("Δεν βρέθηκαν συντεταγμένες για αυτή τη διεύθυνση")
        } catch (error: any) { toast.error(error.message, { id: tid }) }
        finally { setIsGeocoding(false) }
    }

    const columns: ColumnDef<Location>[] = [
        {
            id: "drag",
            header: "",
            cell: () => <GripVertical className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />,
            size: 40
        },
        {
            id: "hq",
            header: () => (
                <span className="text-xs font-semibold text-muted-foreground">Έδρα</span>
            ),
            cell: ({ row }) => {
                const isHq = row.original.isHeadquarters
                return (
                    <button
                        type="button"
                        role="radio"
                        aria-checked={isHq}
                        aria-label={`Ορισμός ${row.original.cityEL ?? row.original.nameEL} ως έδρα`}
                        title={isHq ? "Αυτή είναι η έδρα" : "Ορισμός ως έδρα"}
                        onClick={(e) => { e.stopPropagation(); if (!isHq) handleSetHq(row.original.id) }}
                        className={`flex h-6 w-6 items-center justify-center rounded-full border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                            isHq
                                ? "border-primary bg-primary text-white"
                                : "border-input text-transparent hover:border-primary"
                        }`}
                    >
                        <Building2 className="h-3.5 w-3.5" />
                    </button>
                )
            },
            size: 64
        },
        {
            id: "branding",
            header: "",
            cell: ({ row }) => (
                <div className="w-9 h-9 rounded-lg overflow-hidden bg-muted border border-border p-1 flex items-center justify-center shrink-0">
                    {row.original.logo
                        ? <img src={row.original.logo} className="w-full h-full object-contain" />
                        : <Home className="w-4 h-4 text-muted-foreground" />}
                </div>
            ),
            size: 48
        },
        {
            accessorKey: "nameEL",
            header: ({ column }) => (
                <button onClick={() => column.toggleSorting(column.getIsSorted() === "asc")} className="flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground">
                    Τοποθεσία
                </button>
            ),
            cell: ({ row }) => (
                <div>
                    <p className="font-semibold text-sm text-foreground leading-tight">{row.original.nameEL}</p>
                    <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                        <MapPin className="w-2.5 h-2.5 text-[#E31E2A] shrink-0" />
                        {[row.original.cityEL, row.original.countryEL].filter(Boolean).join(", ") || "—"}
                    </p>
                </div>
            )
        },
        {
            accessorKey: "phone",
            header: () => <span className="text-xs font-semibold text-muted-foreground">Επαφή</span>,
            cell: ({ row }) => (
                <div className="space-y-0.5">
                    <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                        <Phone className="w-3 h-3 text-muted-foreground shrink-0" />
                        {row.original.phone || <span className="text-muted-foreground">—</span>}
                    </p>
                    <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                        <Mail className="w-3 h-3 text-muted-foreground shrink-0" />
                        {row.original.email || <span className="text-muted-foreground">—</span>}
                    </p>
                </div>
            )
        },
        {
            accessorKey: "published",
            header: () => <span className="text-xs font-semibold text-muted-foreground">Κατάσταση</span>,
            cell: ({ row }) => row.original.published ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                    Ενεργό
                </span>
            ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-muted text-muted-foreground border border-border">
                    <span className="w-1.5 h-1.5 rounded-full bg-input shrink-0" />
                    Ανενεργό
                </span>
            )
        },
        {
            id: "actions",
            cell: ({ row }) => (
                <DropdownMenu>
                    <DropdownMenuTrigger asChild onClick={e => e.stopPropagation()}>
                        <Button variant="outline" size="sm" className="h-8 px-3 text-xs font-semibold text-foreground border-input hover:bg-border hover:border-muted-foreground rounded gap-1">
                            Ενέργειες <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-44">
                        <DropdownMenuItem onClick={() => openEdit(row.original)} className="text-sm">
                            <Navigation className="w-3.5 h-3.5 mr-2 text-primary" /> Επεξεργασία
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => window.open(row.original.website || '#', '_blank')} disabled={!row.original.website} className="text-sm">
                            <ExternalLink className="w-3.5 h-3.5 mr-2" /> Άνοιγμα Ιστοτόπου
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-red-500 text-sm" onClick={async () => {
                            if (confirm("Να διαγραφεί αυτή η τοποθεσία;")) {
                                await deleteLocation(row.original.id);
                                setData(data.filter(d => d.id !== row.original.id));
                            }
                        }}>
                            <Trash2 className="w-3.5 h-3.5 mr-2" /> Διαγραφή
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            )
        }
    ]

    const renderExpandedRow = (location: Location) => (
        <div className="mx-4 mb-3 mt-1 rounded-lg border border-border bg-muted overflow-hidden">
            <div className="grid grid-cols-3 divide-x divide-border">
                {/* Address */}
                <div className="p-4 space-y-3">
                    <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground flex items-center gap-1.5">
                        <Compass className="w-3 h-3" /> Διεύθυνση
                    </p>
                    <div className="space-y-2">
                        <div>
                            <p className="text-[length:var(--text-2xs)] font-semibold text-muted-foreground mb-0.5">Ελληνικά</p>
                            <p className="text-sm font-medium text-foreground">{location.addressEL || "—"}</p>
                            <p className="text-xs text-muted-foreground">{[location.zip, location.cityEL, location.countryEL].filter(Boolean).join(" ")}</p>
                        </div>
                        {(location.addressEN || location.cityEN) && (
                            <div>
                                <p className="text-[length:var(--text-2xs)] font-semibold text-muted-foreground mb-0.5">English</p>
                                <p className="text-sm font-medium text-foreground">{location.addressEN || "—"}</p>
                                <p className="text-xs text-muted-foreground">{[location.cityEN, location.countryEN].filter(Boolean).join(", ")}</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Geolocation */}
                <div className="p-4 space-y-3">
                    <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground flex items-center gap-1.5">
                        <Navigation className="w-3 h-3" /> Συντεταγμένες
                    </p>
                    {location.latitude && location.longitude ? (
                        <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded bg-primary/10 border border-primary/30 flex items-center justify-center shrink-0">
                                <MapPin className="w-4 h-4 text-primary" />
                            </div>
                            <div>
                                <p className="text-xs font-mono font-semibold text-foreground">{location.latitude}</p>
                                <p className="text-xs font-mono font-semibold text-foreground">{location.longitude}</p>
                            </div>
                        </div>
                    ) : (
                        <p className="text-xs text-muted-foreground">Δεν έχουν οριστεί συντεταγμένες</p>
                    )}
                </div>

                {/* Contact */}
                <div className="p-4 space-y-3">
                    <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground flex items-center gap-1.5">
                        <Globe className="w-3 h-3" /> Διαδίκτυο
                    </p>
                    <div className="space-y-2">
                        <p className="text-xs flex items-center gap-2 text-muted-foreground">
                            <Mail className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                            {location.email || <span className="text-muted-foreground">—</span>}
                        </p>
                        <p className="text-xs flex items-center gap-2 text-muted-foreground">
                            <Globe className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                            {location.website
                                ? <a href={location.website} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline truncate max-w-[10rem]">{location.website}</a>
                                : <span className="text-muted-foreground">—</span>}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    )

    return (
        <div className="space-y-4">
            <GenericDataTable
                columns={columns} data={data} searchPlaceholder="Αναζήτηση παραρτήματος..." searchColumn="nameEL"
                onAddClick={() => openEdit()} addButtonLabel="Νέο Παράρτημα"
                renderExpandedRow={renderExpandedRow}
                isSortable={true} rowIdKey="id" onReorder={handleReorder}
            />

            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent className="max-w-3xl p-0 overflow-hidden rounded-xl shadow-[0_8px_24px_rgba(0,0,0,0.12),0_2px_6px_rgba(0,0,0,0.08)]">
                    {/* Header */}
                    <DialogHeader className="px-5 py-4 border-b border-border bg-white">
                        <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded bg-primary/10 border border-primary/30 flex items-center justify-center shrink-0">
                                <Map className="w-4 h-4 text-primary" />
                            </div>
                            <div>
                                <DialogTitle className="text-sm font-bold text-foreground">
                                    {editingLocation ? 'Επεξεργασία Τοποθεσίας' : 'Νέα Τοποθεσία'}
                                </DialogTitle>
                                <DialogDescription className="text-xs text-muted-foreground">
                                    {editingLocation ? editingLocation.nameEL : 'Προσθήκη νέου γραφείου ή σημείου παρουσίας'}
                                </DialogDescription>
                            </div>
                        </div>
                    </DialogHeader>

                    {/* Body */}
                    <div className="bg-muted max-h-[75vh] overflow-y-auto px-5 py-4">
                        <div className="grid grid-cols-[220px_1fr] gap-4">

                            {/* Left sidebar */}
                            <div className="space-y-3">
                                {/* Logo */}
                                <div className="bg-white border border-border rounded-lg p-3 text-center">
                                    <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground mb-2">Λογότυπο</p>
                                    <div className="w-14 h-14 rounded-lg bg-muted flex items-center justify-center mx-auto mb-2 border border-border">
                                        {formData.logo
                                            ? <img src={formData.logo} className="w-full h-full object-contain p-1 rounded-lg" />
                                            : <Home className="w-5 h-5 text-muted-foreground" />}
                                    </div>
                                    <Label className="inline-flex h-7 items-center justify-center rounded border border-input bg-white px-3 text-xs font-medium text-foreground cursor-pointer hover:bg-border transition-colors">
                                        <input type="file" className="hidden" accept="image/*" onChange={e => handleLogoUpload(e.target.files?.[0] || null)} />
                                        Μεταφόρτωση λογοτύπου
                                    </Label>
                                </div>

                                {/* Geocode */}
                                <div className="bg-white border border-border rounded-lg p-3 space-y-2.5">
                                    <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground flex items-center gap-1">
                                        <Compass className="w-3 h-3" /> Γεωεντοπισμός
                                    </p>
                                    <div className="space-y-1">
                                        <Label className="text-[length:var(--text-2xs)] font-semibold text-muted-foreground ">Αναζήτηση διεύθυνσης</Label>
                                        <div className="flex gap-1.5">
                                            <Input className="h-8 rounded text-xs border-input focus-visible:ring-primary" value={geocodeQuery} onChange={e => setGeocodeQuery(e.target.value)} placeholder="Street, city…" />
                                            <Button disabled={isGeocoding} onClick={handleGeocode} className="h-8 w-8 p-0 shrink-0 rounded bg-primary hover:bg-primary/90">
                                                {isGeocoding ? <RefreshCcw className="w-3 h-3 animate-spin" /> : <Map className="w-3 h-3" />}
                                            </Button>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                        <div className="space-y-1">
                                            <Label className="text-[length:var(--text-2xs)] font-semibold text-muted-foreground ">Γεωγρ. Πλάτος</Label>
                                            <Input className="h-8 rounded font-mono text-xs border-input focus-visible:ring-primary" value={formData.latitude} onChange={e => setFormData({ ...formData, latitude: e.target.value })} />
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-[length:var(--text-2xs)] font-semibold text-muted-foreground ">Γεωγρ. Μήκος</Label>
                                            <Input className="h-8 rounded font-mono text-xs border-input focus-visible:ring-primary" value={formData.longitude} onChange={e => setFormData({ ...formData, longitude: e.target.value })} />
                                        </div>
                                    </div>
                                </div>

                                {/* Status */}
                                <div className="bg-white border border-border rounded-lg px-3 py-2.5 flex items-center justify-between">
                                    <div>
                                        <p className="text-xs font-semibold text-foreground">Δημοσιευμένο</p>
                                        <p className="text-[length:var(--text-2xs)] text-muted-foreground">Ορατό στους δημόσιους χάρτες</p>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <span className={`text-[length:var(--text-2xs)] font-bold ${formData.published ? 'text-emerald-600' : 'text-muted-foreground'}`}>
                                            {formData.published ? 'Ενεργό' : 'Ανενεργό'}
                                        </span>
                                        <Switch checked={formData.published} onCheckedChange={v => setFormData({ ...formData, published: v })} className="data-[state=checked]:bg-emerald-500 scale-90" />
                                    </div>
                                </div>
                            </div>

                            {/* Right form area */}
                            <div className="space-y-3">
                                {/* Identity */}
                                <div className="bg-white border border-border rounded-lg p-4 space-y-3">
                                    <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground mb-3">Ταυτότητα</p>
                                    <div className="grid grid-cols-2 gap-2">
                                        <div className="space-y-1">
                                            <Label className="text-xs font-semibold text-muted-foreground">Όνομα (ΕΛ) <span className="text-red-500">*</span></Label>
                                            <Input className="h-9 rounded border-input focus-visible:ring-primary font-medium text-sm" value={formData.nameEL ?? ""} onChange={e => setFormData({ ...formData, nameEL: e.target.value })} placeholder="π.χ. Αθήνα" />
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-xs font-semibold text-muted-foreground">Name (EN)</Label>
                                            <Input className="h-9 rounded border-input focus-visible:ring-primary text-sm" value={formData.nameEN ?? ""} onChange={e => setFormData({ ...formData, nameEN: e.target.value })} placeholder="e.g. Athens" />
                                        </div>
                                    </div>
                                </div>

                                {/* Address */}
                                <div className="bg-white border border-border rounded-lg p-4 space-y-3">
                                    <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground mb-3">Διεύθυνση</p>
                                    <div className="grid grid-cols-2 gap-2">
                                        <div className="space-y-1">
                                            <Label className="text-xs font-semibold text-muted-foreground">Διεύθυνση (ΕΛ)</Label>
                                            <Input className="h-9 rounded border-input focus-visible:ring-primary text-sm" value={formData.addressEL ?? ""} onChange={e => setFormData({ ...formData, addressEL: e.target.value })} placeholder="Οδός, αριθμός" />
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-xs font-semibold text-muted-foreground">Address (EN)</Label>
                                            <Input className="h-9 rounded border-input focus-visible:ring-primary text-sm" value={formData.addressEN ?? ""} onChange={e => setFormData({ ...formData, addressEN: e.target.value })} placeholder="Street, number" />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-[1fr_1fr_1fr_1fr_100px] gap-2">
                                        <div className="space-y-1">
                                            <Label className="text-xs font-semibold text-muted-foreground">Πόλη (ΕΛ)</Label>
                                            <Input className="h-9 rounded border-input focus-visible:ring-primary text-sm" value={formData.cityEL ?? ""} onChange={e => setFormData({ ...formData, cityEL: e.target.value })} placeholder="Πόλη" />
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-xs font-semibold text-muted-foreground">City (EN)</Label>
                                            <Input className="h-9 rounded border-input focus-visible:ring-primary text-sm" value={formData.cityEN ?? ""} onChange={e => setFormData({ ...formData, cityEN: e.target.value })} placeholder="City" />
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-xs font-semibold text-muted-foreground">Χώρα (ΕΛ)</Label>
                                            <Input className="h-9 rounded border-input focus-visible:ring-primary text-sm" value={formData.countryEL ?? ""} onChange={e => setFormData({ ...formData, countryEL: e.target.value })} placeholder="Χώρα" />
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-xs font-semibold text-muted-foreground">Country (EN)</Label>
                                            <Input className="h-9 rounded border-input focus-visible:ring-primary text-sm" value={formData.countryEN ?? ""} onChange={e => setFormData({ ...formData, countryEN: e.target.value })} placeholder="Country" />
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-xs font-semibold text-muted-foreground">ΤΚ</Label>
                                            <Input className="h-9 rounded border-input focus-visible:ring-primary font-mono text-sm" value={formData.zip ?? ""} onChange={e => setFormData({ ...formData, zip: e.target.value })} placeholder="TK" />
                                        </div>
                                    </div>
                                </div>

                                {/* Contact */}
                                <div className="bg-white border border-border rounded-lg p-4 space-y-3">
                                    <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground mb-3">Επαφή</p>
                                    <div className="grid grid-cols-3 gap-2">
                                        <div className="space-y-1">
                                            <Label className="text-xs font-semibold text-muted-foreground">Τηλέφωνο</Label>
                                            <Input className="h-9 rounded border-input focus-visible:ring-primary text-sm" value={formData.phone ?? ""} onChange={e => setFormData({ ...formData, phone: e.target.value })} placeholder="+30 210 0000000" />
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-xs font-semibold text-muted-foreground">Ηλ. Ταχυδρομείο</Label>
                                            <Input className="h-9 rounded border-input focus-visible:ring-primary text-sm" type="email" value={formData.email ?? ""} onChange={e => setFormData({ ...formData, email: e.target.value })} placeholder="info@example.com" />
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-xs font-semibold text-muted-foreground">Ιστότοπος</Label>
                                            <Input className="h-9 rounded border-input focus-visible:ring-primary text-sm" type="url" value={formData.website ?? ""} onChange={e => setFormData({ ...formData, website: e.target.value })} placeholder="https://example.com" />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Footer */}
                    <div className="px-5 py-3 border-t border-border bg-white flex justify-end gap-2">
                        <Button variant="ghost" onClick={() => setIsDialogOpen(false)} className="h-8 px-4 text-xs font-semibold text-muted-foreground hover:bg-border hover:text-foreground rounded">
                            Ακύρωση
                        </Button>
                        <Button disabled={isSaving} onClick={handleSave} className="h-8 px-5 text-xs font-semibold bg-primary hover:bg-primary/90 text-white rounded shadow-[0_1px_2px_rgba(0,0,0,0.1),0_2px_4px_rgba(0,120,212,0.25)] transition-colors active:scale-95">
                            {isSaving ? <><RefreshCcw className="w-3 h-3 animate-spin mr-1.5" />Αποθήκευση…</> : "Αποθήκευση"}
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    )
}
