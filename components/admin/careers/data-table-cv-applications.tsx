"use client";

import * as React from "react";
import { toast } from "sonner";
import { ColumnDef } from "@tanstack/react-table";
import {
    ExternalLink,
    ChevronDown,
    Trash2,
    Mail,
    Phone,
    Calendar,
    Briefcase,
    UserCheck,
    UserX,
    FileSpreadsheet,
    FileText,
    ArrowUpDown,
    CheckCircle2,
    AlertCircle,
    Clock,
    Search,
    UserCircle,
    Plus,
    X,
    RefreshCcw
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { updateCvStatus, deleteCvApplication } from "@/app/lib/actions/career";
import { GenericDataTable } from "../shared/generic-data-table";

const STATUS_LABELS: Record<string, string> = { NEW: "Νέα", REVIEWED: "Σε εξέταση", SHORTLISTED: "Επιλεγμένη", REJECTED: "Απορρίφθηκε" }
const STATUS_COLORS: Record<string, string> = {
    NEW: "bg-primary/10 text-primary border border-primary/30",
    REVIEWED: "bg-muted text-muted-foreground border border-border",
    SHORTLISTED: "bg-emerald-50 text-emerald-700 border border-emerald-200",
    REJECTED: "bg-red-50 text-red-600 border border-red-200",
};

export function DataTableCvApplications({ data: init }: { data: any[] }) {
    const [data, setData] = React.useState(init || []);
    const [isMounted, setIsMounted] = React.useState(false);

    React.useEffect(() => { setIsMounted(true); }, []);

    const handleDelete = async (id: string) => {
        if (!confirm("Οριστική διαγραφή προφίλ υποψηφίου;")) return;
        try {
            await deleteCvApplication(id);
            setData((prev: any[]) => prev.filter(d => d.id !== id));
            toast.success("Το αρχείο αιτήσεως διαγράφηκε");
        } catch (e: any) { toast.error(e.message); }
    };

    const columns: ColumnDef<any>[] = [
        {
            id: "firstName",
            accessorKey: "firstName",
            header: () => null,
            cell: () => null,
            enableHiding: false,
        },
        {
            id: "identity",
            header: () => <span className="text-xs font-semibold text-muted-foreground">Υποψήφιος</span>,
            cell: ({ row }) => (
                <div className="flex items-center gap-3 py-1">
                    <div className="w-9 h-9 rounded-lg bg-muted border border-border flex items-center justify-center shrink-0 text-muted-foreground font-semibold text-xs">
                        {row.original.firstName[0]}{row.original.lastName[0]}
                    </div>
                    <div className="flex flex-col">
                        <span className="font-semibold text-sm text-foreground leading-tight">{row.original.firstName} {row.original.lastName}</span>
                        <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                            <span className="flex items-center gap-1"><Mail className="w-3 h-3" /> {row.original.email}</span>
                            {row.original.phone && (
                                <span className="flex items-center gap-1"><Phone className="w-3 h-3" /> {row.original.phone}</span>
                            )}
                        </div>
                    </div>
                </div>
            )
        },
        {
            accessorKey: "position",
            header: () => <span className="text-xs font-semibold text-muted-foreground">Θέση</span>,
            cell: ({ row }) => (
                <div className="flex items-center gap-2">
                    <Briefcase className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                    <span className="text-xs font-semibold text-muted-foreground">
                        {row.original.position?.titleEL || <span className="text-muted-foreground italic">Γενική Αίτηση</span>}
                    </span>
                </div>
            )
        },
        {
            accessorKey: "status",
            header: () => <span className="text-xs font-semibold text-muted-foreground">Κατάσταση</span>,
            cell: ({ row }) => (
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold ${STATUS_COLORS[row.original.status] || "bg-muted text-muted-foreground border border-border"}`}>
                    {STATUS_LABELS[row.original.status] ?? row.original.status}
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
                    <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuItem className="text-sm" onClick={() => window.open(row.original.cvUrl, "_blank")}>
                            <FileSpreadsheet className="w-3.5 h-3.5 mr-2 text-primary" /> Προβολή Βιογραφικού
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <div className="px-2 py-1 text-[length:var(--text-2xs)] font-bold text-muted-foreground">Ενημέρωση Κατάστασης</div>
                        {["REVIEWED", "SHORTLISTED", "REJECTED"].map(s => (
                            <DropdownMenuItem key={s} className="text-sm" onClick={async () => {
                                await updateCvStatus(row.original.id, s);
                                setData((prev: any[]) => prev.map(d => d.id === row.original.id ? { ...d, status: s } : d));
                                toast.success(`Κατάσταση: ${s}`);
                            }}>
                                <span className={`w-2 h-2 rounded-full mr-2 shrink-0 ${s === "REVIEWED" ? "bg-muted-foreground" : s === "SHORTLISTED" ? "bg-emerald-500" : "bg-red-500"}`} />
                                Σήμανση ως {s === "REVIEWED" ? "Αξιολογήθηκε" : s === "SHORTLISTED" ? "Επιλέχθηκε" : "Απορρίφθηκε"}
                            </DropdownMenuItem>
                        ))}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => handleDelete(row.original.id)} className="text-sm text-red-500 focus:bg-red-50 focus:text-red-600">
                            <UserX className="w-3.5 h-3.5 mr-2" /> Αφαίρεση Αίτησης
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
                columns={columns}
                data={data}
                searchPlaceholder="Αναζήτηση υποψηφίου με όνομα..."
                searchColumn="firstName"
                initialColumnVisibility={{ firstName: false }}
                renderExpandedRow={(item) => (
                    <div className="mx-4 mb-3 mt-1 rounded-lg border border-border bg-muted overflow-hidden">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-border">
                            <div className="bg-white p-4 space-y-3">
                                <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground mb-3">Στοιχεία Υποψηφίου</p>
                                <div className="flex items-center gap-3">
                                    <div className="w-12 h-12 rounded-lg bg-muted border border-border flex items-center justify-center shrink-0 text-muted-foreground font-bold text-sm">
                                        {item.firstName[0]}{item.lastName[0]}
                                    </div>
                                    <div>
                                        <p className="text-sm font-semibold text-foreground">{item.firstName} {item.lastName}</p>
                                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold ${STATUS_COLORS[item.status] || "bg-muted text-muted-foreground border border-border"}`}>{STATUS_LABELS[item.status] ?? item.status}</span>
                                    </div>
                                </div>
                                <div className="pt-3 border-t border-border space-y-1.5">
                                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                        <Mail className="w-3 h-3 text-muted-foreground shrink-0" />
                                        {item.email}
                                    </div>
                                    {item.phone && (
                                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                            <Phone className="w-3 h-3 text-muted-foreground shrink-0" />
                                            {item.phone}
                                        </div>
                                    )}
                                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                        <Calendar className="w-3 h-3 text-muted-foreground shrink-0" />
                                        Υπέβαλε: {new Date(item.createdAt).toLocaleDateString("el-GR")}
                                    </div>
                                </div>
                            </div>
                            <div className="bg-white p-4 space-y-3">
                                <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground mb-3">Συνοδευτική Επιστολή</p>
                                <p className="text-sm leading-relaxed text-muted-foreground italic">
                                    {item.coverLetter ? `"${item.coverLetter}"` : <span className="not-italic text-muted-foreground">Δεν υποβλήθηκε συνοδευτική επιστολή.</span>}
                                </p>
                                <div className="pt-3 border-t border-border">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="h-8 px-4 text-xs font-semibold text-foreground border-input hover:bg-border rounded gap-2"
                                        onClick={() => window.open(item.cvUrl, "_blank")}
                                    >
                                        <FileSpreadsheet className="w-3.5 h-3.5 text-primary" /> Λήψη Βιογραφικού
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            />
        </div>
    );
}
