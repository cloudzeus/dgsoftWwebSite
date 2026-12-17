"use client";

import * as React from "react";
import { toast } from "sonner";
import { ColumnDef } from "@tanstack/react-table";
import {
    GripVertical,
    Plus,
    ChevronDown,
    RefreshCcw,
    X,
    Users,
    Mail,
    Phone,
    FileText,
    Calendar,
    Edit,
    Trash2,
    Briefcase,
    MapPin,
    Clock,
    Zap,
    ExternalLink,
    FileSpreadsheet,
    UserCheck,
    UserX,
    Search
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { createPosition, updatePosition, deletePosition, updatePositionOrder, updateCvStatus, deleteCvApplication } from "@/app/lib/actions/career";
import { GenericDataTable } from "../shared/generic-data-table";

type CvApplication = {
    id: string; firstName: string; lastName: string; phone?: string | null;
    email: string; cvUrl: string; coverLetter?: string | null;
    status: string; createdAt: Date;
};

type Position = {
    id: string; slug: string;
    titleEL: string; titleEN?: string | null;
    descriptionEL?: string | null; descriptionEN?: string | null;
    departmentEL?: string | null; departmentEN?: string | null;
    cityEL?: string | null; cityEN?: string | null;
    typeEL?: string | null; typeEN?: string | null;
    dutiesEL?: any | null; dutiesEN?: any | null;
    skillsEL?: any | null; skillsEN?: any | null;
    published: boolean; order: number;
    _count?: { applications: number };
    applications: CvApplication[];
};

const EMPTY = {
    titleEL: "", titleEN: "", descriptionEL: "", descriptionEN: "",
    departmentEL: "", departmentEN: "", cityEL: "", cityEN: "",
    typeEL: "", typeEN: "",
    dutiesEL: [] as string[], dutiesEN: [] as string[],
    skillsEL: [] as string[], skillsEN: [] as string[],
    published: true, order: 0, slug: "",
};

const CV_STATUS_COLORS: Record<string, string> = {
    NEW: "bg-primary/10 text-primary border border-primary/30",
    REVIEWED: "bg-muted text-muted-foreground border border-border",
    SHORTLISTED: "bg-emerald-50 text-emerald-700 border border-emerald-200",
    REJECTED: "bg-red-50 text-red-600 border border-red-200",
};

function ArrayInput({ label, values, onChange, placeholder }: { label: string; values: string[]; onChange: (v: string[]) => void, placeholder?: string }) {
    const [draft, setDraft] = React.useState("");
    return (
        <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-muted-foreground">{label}</Label>
            <div className="flex gap-1.5">
                <Input
                    className="h-9 rounded border-input focus-visible:ring-primary text-sm"
                    value={draft}
                    placeholder={placeholder || "Προσθήκη στοιχείου…"}
                    onChange={e => setDraft(e.target.value)}
                    onKeyDown={e => { if (e.key === "Enter" && draft.trim()) { onChange([...values, draft.trim()]); setDraft(""); e.preventDefault(); } }}
                />
                <Button
                    size="icon"
                    className="h-9 w-9 shrink-0 rounded bg-primary hover:bg-primary/90 text-white"
                    onClick={() => { if (draft.trim()) { onChange([...values, draft.trim()]); setDraft(""); } }}
                >
                    <Plus className="w-3.5 h-3.5" />
                </Button>
            </div>
            {values.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                    {values.map((v, i) => (
                        <span
                            key={i}
                            className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded text-xs font-medium bg-muted text-foreground border border-border"
                        >
                            {v}
                            <button
                                onClick={() => onChange(values.filter((_, j) => j !== i))}
                                className="w-3.5 h-3.5 rounded flex items-center justify-center hover:bg-red-100 hover:text-red-500 transition-colors"
                            >
                                <X className="w-2.5 h-2.5" />
                            </button>
                        </span>
                    ))}
                </div>
            )}
        </div>
    );
}

export function DataTablePositions({ data: init }: { data: Position[] }) {
    const [data, setData] = React.useState<Position[]>(init || []);
    const [isMounted, setIsMounted] = React.useState(false);
    const [open, setOpen] = React.useState(false);
    const [editing, setEditing] = React.useState<Position | null>(null);
    const [saving, setSaving] = React.useState(false);
    const [translating, setTranslating] = React.useState(false);
    const [form, setForm] = React.useState({ ...EMPTY });

    React.useEffect(() => { setIsMounted(true); }, []);

    const openEdit = (item?: Position) => {
        if (item) {
            setEditing(item);
            setForm({
                titleEL: item.titleEL || "", titleEN: item.titleEN || "",
                descriptionEL: item.descriptionEL || "", descriptionEN: item.descriptionEN || "",
                departmentEL: item.departmentEL || "", departmentEN: item.departmentEN || "",
                cityEL: item.cityEL || "", cityEN: item.cityEN || "",
                typeEL: item.typeEL || "", typeEN: item.typeEN || "",
                dutiesEL: (item.dutiesEL as string[]) || [], dutiesEN: (item.dutiesEN as string[]) || [],
                skillsEL: (item.skillsEL as string[]) || [], skillsEN: (item.skillsEN as string[]) || [],
                published: item.published, order: item.order, slug: item.slug,
            });
        } else {
            setEditing(null);
            setForm({ ...EMPTY, order: data.length });
        }
        setOpen(true);
    };

    const handleSave = async () => {
        if (!form.titleEL.trim()) return toast.error("Ο τίτλος θέσης είναι υποχρεωτικός");
        setSaving(true);
        try {
            const slug = form.slug || form.titleEL.toLowerCase().replace(/[^a-z0-9\s-]/g, "").replace(/\s+/g, "-").replace(/-+/g, "-").trim();
            const payload = { ...form, slug, order: Number(form.order) };
            if (editing) {
                const updated = await updatePosition(editing.id, payload);
                setData(prev => prev.map(d => d.id === editing.id ? { ...d, ...updated } : d));
                toast.success("Η θέση ενημερώθηκε");
            } else {
                const created = await createPosition(payload);
                setData(prev => [...prev, { ...(created as any), applications: [] }]);
                toast.success("Η θέση δημιουργήθηκε");
            }
            setOpen(false);
        } catch (e: any) { toast.error(e.message); }
        finally { setSaving(false); }
    };

    const handleReorder = async (newData: Position[]) => {
        setData(newData);
        try { await updatePositionOrder(newData.map(d => d.id)); toast.success("Η σειρά αποθηκεύτηκε"); }
        catch { toast.error("Η αναδιάταξη απέτυχε"); }
    };

    const runAiTranslation = async () => {
        setTranslating(true);
        const tid = toast.loading("Μετάφραση θέσης…");
        try {
            const res = await fetch("/api/admin/translate", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    text: JSON.stringify({
                        title: form.titleEL, desc: form.descriptionEL, dept: form.departmentEL, city: form.cityEL, type: form.typeEL,
                        duties: form.dutiesEL, skills: form.skillsEL
                    }), targetLang: "English"
                }),
            });
            const d = await res.json();
            if (!res.ok) throw new Error(d.error);
            const parsed = JSON.parse(d.translated);
            setForm(prev => ({
                ...prev, titleEN: parsed.title, descriptionEN: parsed.desc, departmentEN: parsed.dept, cityEN: parsed.city, typeEN: parsed.type,
                dutiesEN: parsed.duties, skillsEN: parsed.skills
            }));
            toast.success("Η μετάφραση είναι έτοιμη", { id: tid });
        } catch (e: any) { toast.error(e.message, { id: tid }); }
        finally { setTranslating(false); }
    };

    const columns: ColumnDef<Position>[] = [
        {
            id: "drag",
            header: "",
            cell: () => <GripVertical className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />,
            size: 40
        },
        {
            id: "type-badge",
            header: "",
            cell: ({ row }) => (
                <div className="w-9 h-9 rounded-lg bg-muted border border-border p-1 flex items-center justify-center shrink-0">
                    <Briefcase className="w-4 h-4 text-muted-foreground" />
                </div>
            ),
            size: 48
        },
        {
            accessorKey: "titleEL",
            header: () => <span className="text-xs font-semibold text-muted-foreground">Θέση</span>,
            cell: ({ row }) => (
                <div>
                    <p className="font-semibold text-sm text-foreground leading-tight">{row.original.titleEL}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                        {row.original.departmentEL && (
                            <span className="text-[length:var(--text-2xs)] font-semibold text-muted-foreground">{row.original.departmentEL}</span>
                        )}
                        {row.original.departmentEL && row.original.cityEL && (
                            <span className="w-1 h-1 rounded-full bg-border shrink-0" />
                        )}
                        {row.original.cityEL && (
                            <span className="text-[length:var(--text-2xs)] font-semibold text-muted-foreground flex items-center gap-0.5">
                                <MapPin className="w-2.5 h-2.5" />{row.original.cityEL}
                            </span>
                        )}
                    </div>
                </div>
            )
        },
        {
            id: "type",
            header: () => <span className="text-xs font-semibold text-muted-foreground">Τύπος</span>,
            cell: ({ row }) => row.original.typeEL ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-primary/10 text-primary border border-primary/30">
                    <Clock className="w-3 h-3" />{row.original.typeEL}
                </span>
            ) : (
                <span className="text-muted-foreground text-xs">—</span>
            )
        },
        {
            id: "yield",
            header: () => <span className="text-xs font-semibold text-muted-foreground">Αιτήσεις</span>,
            cell: ({ row }) => {
                const count = row.original._count?.applications ?? row.original.applications?.length ?? 0;
                return (
                    <div className="flex items-center gap-2">
                        <div className="w-9 h-9 rounded-lg bg-muted border border-border p-1 flex items-center justify-center shrink-0">
                            <Users className="w-4 h-4 text-muted-foreground" />
                        </div>
                        <span className="text-xs font-semibold text-muted-foreground">{count}</span>
                    </div>
                );
            }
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
                    Πρόχειρο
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
                            <Edit className="w-3.5 h-3.5 mr-2 text-primary" /> Επεξεργασία θέσης
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => window.open(`/careers/${row.original.slug}`, "_blank")} className="text-sm">
                            <ExternalLink className="w-3.5 h-3.5 mr-2" /> Προβολή αγγελίας
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                            className="text-red-500 text-sm"
                            onClick={() => { if (confirm("Διαγραφή αυτής της θέσης;")) deletePosition(row.original.id).then(() => setData(d => d.filter(x => x.id !== row.original.id))) }}
                        >
                            <Trash2 className="w-3.5 h-3.5 mr-2" /> Διαγραφή
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            )
        }
    ];

    if (!isMounted) return null;

    return (
        <div className="space-y-4">
            <GenericDataTable
                columns={columns} data={data} searchPlaceholder="Αναζήτηση θέσεων…" searchColumn="titleEL"
                onAddClick={() => openEdit()} addButtonLabel="Νέα Θέση"
                isSortable={true} onReorder={handleReorder}
                renderExpandedRow={(item) => (
                    <div className="mx-4 mb-3 mt-1 rounded-lg border border-border bg-muted overflow-hidden">
                        {/* Expanded header */}
                        <div className="px-4 py-3 border-b border-border bg-white flex items-center justify-between">
                            <div>
                                <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground">Αιτήσεις Υποψηφίων</p>
                                <p className="text-sm font-semibold text-foreground mt-0.5">
                                    {item.applications?.length || 0} προφίλ για {item.titleEL}
                                </p>
                            </div>
                            <div className="flex gap-1.5">
                                {item.typeEL && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-primary/10 text-primary border border-primary/30">
                                        {item.typeEL}
                                    </span>
                                )}
                                {item.cityEL && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-muted text-muted-foreground border border-border">
                                        <MapPin className="w-3 h-3" />{item.cityEL}
                                    </span>
                                )}
                            </div>
                        </div>
                        <div className="p-4">
                            <CvApplicationsPanel applications={item.applications || []} positionTitle={item.titleEL} />
                        </div>
                    </div>
                )}
            />

            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="max-w-4xl p-0 overflow-hidden rounded-xl shadow-[0_8px_24px_rgba(0,0,0,0.12),0_2px_6px_rgba(0,0,0,0.08)]">
                    {/* Header */}
                    <DialogHeader className="px-5 py-4 border-b border-border bg-white">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-lg bg-primary/10 border border-primary/30 flex items-center justify-center shrink-0">
                                    <Briefcase className="w-4 h-4 text-primary" />
                                </div>
                                <div>
                                    <DialogTitle className="text-sm font-bold text-foreground">
                                        {editing ? "Επεξεργασία Θέσης" : "Νέα Θέση"}
                                    </DialogTitle>
                                    <DialogDescription className="text-xs text-muted-foreground">
                                        {editing ? editing.titleEL : "Ρύθμιση απαιτήσεων και δεξιοτήτων θέσης."}
                                    </DialogDescription>
                                </div>
                            </div>
                            <Button
                                onClick={runAiTranslation}
                                disabled={translating}
                                className="bg-primary hover:bg-primary/90 h-8 px-3 text-xs font-semibold rounded text-white gap-1.5"
                            >
                                {translating ? <RefreshCcw className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                                AI Μετάφραση
                            </Button>
                        </div>
                    </DialogHeader>

                    {/* Body */}
                    <div className="bg-muted px-5 py-4 max-h-[75vh] overflow-y-auto">
                        <Tabs defaultValue="greek">
                            <TabsList className="h-8 mb-4 gap-0.5 bg-white border border-border p-0.5 rounded">
                                <TabsTrigger value="greek" className="text-xs font-semibold px-3 h-7 rounded data-[state=active]:bg-muted data-[state=active]:shadow-sm">
                                    Ελληνικά (GR)
                                </TabsTrigger>
                                <TabsTrigger value="english" className="text-xs font-semibold px-3 h-7 rounded data-[state=active]:bg-muted data-[state=active]:shadow-sm">
                                    Αγγλικά (EN)
                                </TabsTrigger>
                                <TabsTrigger value="governance" className="text-xs font-semibold px-3 h-7 rounded data-[state=active]:bg-muted data-[state=active]:shadow-sm">
                                    Ρυθμίσεις
                                </TabsTrigger>
                            </TabsList>

                            <TabsContent value="greek" className="space-y-3 animate-in fade-in duration-200 mt-0">
                                <div className="bg-white border border-border rounded-lg p-4 space-y-3">
                                    <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground mb-3">Ταυτότητα</p>
                                    <div className="space-y-1">
                                        <Label className="text-xs font-semibold text-muted-foreground">Τίτλος Θέσης <span className="text-red-500">*</span></Label>
                                        <Input
                                            className="h-9 rounded border-input focus-visible:ring-primary text-sm font-medium"
                                            placeholder="π.χ. Διευθυντής Μάρκετινγκ"
                                            value={form.titleEL}
                                            onChange={e => setForm({ ...form, titleEL: e.target.value })}
                                        />
                                    </div>
                                    <div className="grid grid-cols-3 gap-2">
                                        <div className="space-y-1">
                                            <Label className="text-xs font-semibold text-muted-foreground">Τμήμα</Label>
                                            <Input className="h-9 rounded border-input focus-visible:ring-primary text-sm" value={form.departmentEL} onChange={e => setForm({ ...form, departmentEL: e.target.value })} placeholder="π.χ. Μάρκετινγκ" />
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-xs font-semibold text-muted-foreground">Πόλη</Label>
                                            <Input className="h-9 rounded border-input focus-visible:ring-primary text-sm" value={form.cityEL} onChange={e => setForm({ ...form, cityEL: e.target.value })} placeholder="π.χ. Αθήνα" />
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-xs font-semibold text-muted-foreground">Τύπος</Label>
                                            <Input className="h-9 rounded border-input focus-visible:ring-primary text-sm" value={form.typeEL} onChange={e => setForm({ ...form, typeEL: e.target.value })} placeholder="π.χ. Πλήρης Απασχόληση" />
                                        </div>
                                    </div>
                                </div>
                                <div className="bg-white border border-border rounded-lg p-4 space-y-3">
                                    <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground mb-3">Περιγραφή</p>
                                    <Textarea
                                        rows={4}
                                        className="rounded border-input focus-visible:ring-primary text-sm resize-none"
                                        placeholder="Περιγράψτε τον ρόλο και τη σημασία του…"
                                        value={form.descriptionEL}
                                        onChange={e => setForm({ ...form, descriptionEL: e.target.value })}
                                    />
                                </div>
                                <div className="bg-white border border-border rounded-lg p-4 space-y-3">
                                    <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground mb-3">Απαιτήσεις</p>
                                    <div className="grid grid-cols-2 gap-4">
                                        <ArrayInput label="Καθήκοντα" values={form.dutiesEL} onChange={v => setForm({ ...form, dutiesEL: v })} placeholder="Προσθήκη καθήκοντος…" />
                                        <ArrayInput label="Δεξιότητες" values={form.skillsEL} onChange={v => setForm({ ...form, skillsEL: v })} placeholder="Προσθήκη δεξιότητας…" />
                                    </div>
                                </div>
                            </TabsContent>

                            <TabsContent value="english" className="space-y-3 animate-in fade-in duration-200 mt-0">
                                <div className="bg-white border border-border rounded-lg p-4 space-y-3">
                                    <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground mb-3">Ταυτότητα (EN)</p>
                                    <div className="space-y-1">
                                        <Label className="text-xs font-semibold text-muted-foreground">Τίτλος Θέσης (EN)</Label>
                                        <Input
                                            className="h-9 rounded border-input focus-visible:ring-primary text-sm font-medium"
                                            value={form.titleEN || ""}
                                            onChange={e => setForm({ ...form, titleEN: e.target.value })}
                                        />
                                    </div>
                                    <div className="grid grid-cols-3 gap-2">
                                        <div className="space-y-1">
                                            <Label className="text-xs font-semibold text-muted-foreground">Τμήμα (EN)</Label>
                                            <Input className="h-9 rounded border-input focus-visible:ring-primary text-sm" value={form.departmentEN || ""} onChange={e => setForm({ ...form, departmentEN: e.target.value })} />
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-xs font-semibold text-muted-foreground">Πόλη (EN)</Label>
                                            <Input className="h-9 rounded border-input focus-visible:ring-primary text-sm" value={form.cityEN || ""} onChange={e => setForm({ ...form, cityEN: e.target.value })} />
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-xs font-semibold text-muted-foreground">Τύπος (EN)</Label>
                                            <Input className="h-9 rounded border-input focus-visible:ring-primary text-sm" value={form.typeEN || ""} onChange={e => setForm({ ...form, typeEN: e.target.value })} />
                                        </div>
                                    </div>
                                </div>
                                <div className="bg-white border border-border rounded-lg p-4 space-y-3">
                                    <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground mb-3">Περιγραφή (EN)</p>
                                    <Textarea
                                        rows={4}
                                        className="rounded border-input focus-visible:ring-primary text-sm resize-none"
                                        value={form.descriptionEN || ""}
                                        onChange={e => setForm({ ...form, descriptionEN: e.target.value })}
                                    />
                                </div>
                                <div className="bg-white border border-border rounded-lg p-4 space-y-3">
                                    <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground mb-3">Απαιτήσεις (EN)</p>
                                    <div className="grid grid-cols-2 gap-4">
                                        <ArrayInput label="Καθήκοντα (EN)" values={form.dutiesEN} onChange={v => setForm({ ...form, dutiesEN: v })} />
                                        <ArrayInput label="Δεξιότητες (EN)" values={form.skillsEN} onChange={v => setForm({ ...form, skillsEN: v })} />
                                    </div>
                                </div>
                            </TabsContent>

                            <TabsContent value="governance" className="space-y-3 animate-in fade-in duration-200 mt-0">
                                <div className="bg-white border border-border rounded-lg p-4 space-y-3">
                                    <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground mb-3">URL & Σειρά</p>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="space-y-1">
                                            <Label className="text-xs font-semibold text-muted-foreground">URL Slug</Label>
                                            <Input
                                                className="h-9 rounded border-input focus-visible:ring-primary text-sm font-mono text-primary"
                                                value={form.slug}
                                                onChange={e => setForm({ ...form, slug: e.target.value })}
                                                placeholder="αυτόματη-δημιουργία-από-τίτλο"
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-xs font-semibold text-muted-foreground">Σειρά Εμφάνισης</Label>
                                            <Input
                                                type="number"
                                                className="h-9 rounded border-input focus-visible:ring-primary text-sm"
                                                value={form.order}
                                                onChange={e => setForm({ ...form, order: Number(e.target.value) })}
                                            />
                                        </div>
                                    </div>
                                </div>
                                <div className="bg-white border border-border rounded-lg p-4 flex items-center justify-between">
                                    <div>
                                        <p className="text-xs font-semibold text-muted-foreground">Δημοσιευμένο</p>
                                        <p className="text-xs text-muted-foreground mt-0.5">Κάντε αυτή τη θέση ορατή στο κοινό.</p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className={`text-xs font-bold ${form.published ? "text-emerald-600" : "text-muted-foreground"}`}>
                                            {form.published ? "Ενεργό" : "Πρόχειρο"}
                                        </span>
                                        <Switch
                                            checked={form.published}
                                            onCheckedChange={v => setForm({ ...form, published: v })}
                                            className="data-[state=checked]:bg-emerald-500 scale-90"
                                        />
                                    </div>
                                </div>
                            </TabsContent>
                        </Tabs>
                    </div>

                    {/* Footer */}
                    <div className="px-5 py-3 border-t border-border bg-white flex justify-end gap-2">
                        <Button
                            variant="ghost"
                            onClick={() => setOpen(false)}
                            className="h-8 px-4 text-xs font-semibold text-muted-foreground hover:bg-border hover:text-foreground rounded"
                        >
                            Ακύρωση
                        </Button>
                        <Button
                            disabled={saving}
                            onClick={handleSave}
                            className="h-8 px-5 text-xs font-semibold bg-primary hover:bg-primary/90 text-white rounded shadow-[0_1px_2px_rgba(0,0,0,0.1),0_2px_4px_rgba(0,120,212,0.25)] transition-colors active:scale-95"
                        >
                            {saving ? <><RefreshCcw className="w-3 h-3 animate-spin mr-1.5" />Αποθήκευση…</> : (editing ? "Αποθήκευση Αλλαγών" : "Δημιουργία Θέσης")}
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}

function CvApplicationsPanel({ applications: init, positionTitle }: { applications: CvApplication[]; positionTitle: string }) {
    const [apps, setApps] = React.useState(init);

    if (apps.length === 0) return (
        <div className="flex flex-col items-center justify-center py-10 border border-dashed border-border rounded-lg bg-white">
            <div className="w-10 h-10 bg-muted rounded-lg border border-border flex items-center justify-center mb-3">
                <Search className="w-4.5 h-4.5 text-muted-foreground" />
            </div>
            <p className="text-xs font-semibold text-muted-foreground">Δεν υπάρχουν αιτήσεις ακόμα</p>
        </div>
    );

    return (
        <div className="space-y-2">
            {apps.map(app => (
                <div
                    key={app.id}
                    className="bg-white rounded-lg border border-border px-4 py-3 flex flex-wrap items-center gap-4 hover:border-primary/30 transition-colors"
                >
                    {/* Initials badge */}
                    <div className="w-9 h-9 rounded-lg bg-muted border border-border flex items-center justify-center shrink-0 text-muted-foreground font-semibold text-xs">
                        {app.firstName[0]}{app.lastName[0]}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-[10rem]">
                        <p className="text-sm font-semibold text-foreground leading-tight">{app.firstName} {app.lastName}</p>
                        <div className="flex items-center gap-3 mt-0.5">
                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                                <Mail className="w-3 h-3 text-muted-foreground" />{app.email}
                            </span>
                            {app.phone && (
                                <span className="text-xs text-muted-foreground flex items-center gap-1">
                                    <Phone className="w-3 h-3 text-muted-foreground" />{app.phone}
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Meta */}
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Calendar className="w-3 h-3" />{new Date(app.createdAt).toLocaleDateString("el-GR")}
                        </span>
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold ${CV_STATUS_COLORS[app.status] || "bg-muted text-muted-foreground border border-border"}`}>
                            {app.status}
                        </span>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1.5 pl-4 border-l border-border">
                        <Button
                            variant="outline"
                            size="sm"
                            className="h-8 px-3 text-xs font-semibold text-foreground border-input hover:bg-border rounded gap-1"
                            onClick={() => window.open(app.cvUrl, "_blank")}
                        >
                            <FileSpreadsheet className="w-3.5 h-3.5 text-primary" /> Προβολή Βιογραφικού
                        </Button>

                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    variant="outline"
                                    size="icon"
                                    className="h-8 w-8 rounded border-input hover:bg-border text-muted-foreground"
                                >
                                    <ChevronDown className="w-3.5 h-3.5" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                                <div className="px-2 py-1.5 text-[length:var(--text-2xs)] font-bold text-muted-foreground">Ενημέρωση Κατάστασης</div>
                                {["REVIEWED", "SHORTLISTED", "REJECTED"].map(s => (
                                    <DropdownMenuItem
                                        key={s}
                                        onClick={async () => {
                                            await updateCvStatus(app.id, s);
                                            setApps(prev => prev.map(a => a.id === app.id ? { ...a, status: s } : a));
                                            toast.success(`Κατάσταση: ${s}`);
                                        }}
                                    >
                                        <span className={`w-2 h-2 rounded-full mr-2 shrink-0 ${s === "REVIEWED" ? "bg-muted-foreground" : s === "SHORTLISTED" ? "bg-emerald-500" : "bg-red-500"}`} />
                                        <span className="text-xs font-medium">{s.charAt(0) + s.slice(1).toLowerCase()}</span>
                                    </DropdownMenuItem>
                                ))}
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                    className="text-red-500 focus:bg-red-50 focus:text-red-600"
                                    onClick={async () => {
                                        if (!confirm("Αφαίρεση αυτής της αίτησης;")) return;
                                        await deleteCvApplication(app.id);
                                        setApps(prev => prev.filter(a => a.id !== app.id));
                                        toast.success("Η αίτηση αφαιρέθηκε");
                                    }}
                                >
                                    <UserX className="w-3.5 h-3.5 mr-2" />
                                    <span className="text-xs font-medium">Αφαίρεση Αίτησης</span>
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                </div>
            ))}
        </div>
    );
}
