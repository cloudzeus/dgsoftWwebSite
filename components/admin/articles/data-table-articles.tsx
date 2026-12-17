"use client"

import * as React from "react"
import { ColumnDef } from "@tanstack/react-table"
import {
    ChevronDown,
    GripVertical,
    Trash2,
    ImageIcon,
    RefreshCcw,
    Plus,
    Sparkles,
    Wand2,
    Layout,
    FileText,
    ExternalLink,
    Tag,
} from "lucide-react"

import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from "@dnd-kit/core"
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { toast } from "sonner"
import { MediaPicker } from "@/components/admin/media/media-picker"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

import { createArticle, updateArticle, deleteArticle, updateArticleOrder, createArticleCategory } from "@/app/lib/actions/article"
import { GenericDataTable } from "../shared/generic-data-table"

export type ArticleMedia = { id: string, type: string, url: string, order: number }
export type ArticleCategory = { id: string, nameEL: string, nameEN: string }
export type Article = {
    id: string
    titleEL: string
    titleEN: string | null
    slug: string
    shortDescriptionEL: string | null
    shortDescriptionEN: string | null
    descriptionEL: string | null
    descriptionEN: string | null
    metaTitleEL: string | null
    metaTitleEN: string | null
    metaDescriptionEL: string | null
    metaDescriptionEN: string | null
    keywordsEL: string | null
    keywordsEN: string | null
    featureImage: string | null
    published: boolean
    order: number
    categories: ArticleCategory[]
    media: ArticleMedia[]
}

const MediaSortableItem = ({
    item, isCover, onSetCover, onDelete
}: {
    item: ArticleMedia
    isCover: boolean
    onSetCover: () => void
    onDelete: (id: string) => void
}) => {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id || item.url })
    const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 }
    return (
        <div ref={setNodeRef} style={style} className="flex items-center gap-3 p-3 border border-border rounded-lg bg-white mb-1.5 group hover:shadow-sm transition-all">
            <div {...attributes} {...listeners} className="cursor-grab active:cursor-grabbing p-1.5 hover:bg-muted rounded">
                <GripVertical className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="w-9 h-9 rounded-lg overflow-hidden bg-muted border border-border shrink-0">
                {item.type === "IMAGE"
                    ? <img src={item.url} alt="media" className="w-full h-full object-cover" />
                    : <video src={item.url} className="w-full h-full object-cover" muted />
                }
            </div>
            <div className="flex-1 min-w-0">
                <p className="text-xs font-mono text-muted-foreground truncate">{item.url.split('/').pop()}</p>
                <div className="mt-1 flex items-center gap-2">
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[length:var(--text-2xs)] font-semibold bg-muted text-muted-foreground border border-border ">
                        {item.type}
                    </span>
                    {isCover && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[length:var(--text-2xs)] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" /> Εξώφυλλο
                        </span>
                    )}
                </div>
            </div>
            <div className="flex items-center gap-1.5">
                {!isCover && (
                    <Button size="sm" variant="ghost" onClick={onSetCover} className="h-7 text-xs font-semibold text-muted-foreground hover:bg-border">
                        Ορισμός Εξωφύλλου
                    </Button>
                )}
                <Button size="icon" variant="ghost" onClick={() => onDelete(item.id || item.url)} className="text-muted-foreground hover:text-red-500 h-7 w-7 hover:bg-red-50">
                    <Trash2 className="h-3.5 w-3.5" />
                </Button>
            </div>
        </div>
    )
}

export function DataTableArticles({
    data: initialData,
    allCategories: initialCategories
}: {
    data: Article[]
    allCategories: ArticleCategory[]
}) {
    const [data, setData] = React.useState<Article[]>(initialData || [])
    const [allCategories, setAllCategories] = React.useState<ArticleCategory[]>(initialCategories || [])
    const [isMounted, setIsMounted] = React.useState(false)

    React.useEffect(() => { setIsMounted(true) }, [])

    const [isDialogOpen, setIsDialogOpen] = React.useState(false)
    const [editingArticle, setEditingArticle] = React.useState<Article | null>(null)
    const [isSaving, setIsSaving] = React.useState(false)
    const [isGenerating, setIsGenerating] = React.useState(false)
    const [mediaPickerOpen, setMediaPickerOpen] = React.useState(false)

    const [formData, setFormData] = React.useState({
        titleEL: "", titleEN: "", slug: "", shortDescriptionEL: "", shortDescriptionEN: "",
        descriptionEL: "", descriptionEN: "", featureImage: "", published: true,
        metaTitleEL: "", metaTitleEN: "", metaDescriptionEL: "", metaDescriptionEN: "",
        keywordsEL: "", keywordsEN: "",
        categories: [] as ArticleCategory[], media: [] as ArticleMedia[]
    })

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
    )

    const handleReorder = async (newData: Article[]) => {
        setData(newData)
        try {
            await updateArticleOrder(newData.map(d => d.id))
            toast.success("Η σειρά συγχρονίστηκε")
        } catch {
            toast.error("Αποτυχία συγχρονισμού σειράς")
            setData(initialData)
        }
    }

    const openEdit = (article?: Article) => {
        if (article) {
            setEditingArticle(article)
            setFormData({
                titleEL: article.titleEL, titleEN: article.titleEN || "", slug: article.slug,
                shortDescriptionEL: article.shortDescriptionEL || "", shortDescriptionEN: article.shortDescriptionEN || "",
                descriptionEL: article.descriptionEL || "", descriptionEN: article.descriptionEN || "",
                metaTitleEL: article.metaTitleEL || "", metaTitleEN: article.metaTitleEN || "",
                metaDescriptionEL: article.metaDescriptionEL || "", metaDescriptionEN: article.metaDescriptionEN || "",
                keywordsEL: article.keywordsEL || "", keywordsEN: article.keywordsEN || "",
                featureImage: article.featureImage || "", published: article.published,
                categories: article.categories || [], media: article.media || []
            })
        } else {
            setEditingArticle(null)
            setFormData({
                titleEL: "", titleEN: "", slug: "", shortDescriptionEL: "", shortDescriptionEN: "",
                descriptionEL: "", descriptionEN: "", featureImage: "", published: true,
                metaTitleEL: "", metaTitleEN: "", metaDescriptionEL: "", metaDescriptionEN: "",
                keywordsEL: "", keywordsEN: "",
                categories: [], media: []
            })
        }
        setIsDialogOpen(true)
    }

    const handleSave = async () => {
        setIsSaving(true)
        try {
            if (editingArticle) {
                const res = await updateArticle(editingArticle.id, formData)
                setData(data.map(d => d.id === res.id ? res as any : d))
                toast.success("Το άρθρο ενημερώθηκε")
            } else {
                const res = await createArticle(formData)
                setData([...data, res as any])
                toast.success("Το άρθρο δημιουργήθηκε")
            }
            setIsDialogOpen(false)
        } catch (err: any) {
            toast.error(err.message)
        } finally {
            setIsSaving(false)
        }
    }

    const translateField = async (sourceText: string, targetField: string) => {
        if (!sourceText) return
        toast.loading("Μετάφραση σε εξέλιξη...", { id: targetField })
        try {
            const res = await fetch("/api/admin/translate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ text: sourceText, targetLang: "en" })
            })
            const d = await res.json()
            if (!res.ok) throw new Error(d.error)
            setFormData(prev => ({ ...prev, [targetField]: d.text }))
            toast.success("Η μετάφραση εφαρμόστηκε", { id: targetField })
        } catch (err: any) {
            toast.error(err.message, { id: targetField })
        }
    }

    const handleGenerateArticle = async () => {
        if (!formData.titleEL) return toast.error("Εισάγετε πρώτα έναν Ελληνικό Τίτλο!")
        setIsGenerating(true)
        const tid = toast.loading("Το AI δημιουργεί το SEO άρθρο σας...")
        try {
            const res = await fetch("/api/admin/articles/generate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ title: formData.titleEL })
            })
            const d = await res.json()
            if (!res.ok) throw new Error(d.error)

            const mappedCategories: ArticleCategory[] = []
            let currentCats = [...allCategories]

            if (d.categories && Array.isArray(d.categories)) {
                for (const cat of d.categories) {
                    const existing = currentCats.find(c => c.nameEL.toLowerCase() === cat.nameEL.toLowerCase())
                    if (existing) {
                        mappedCategories.push(existing)
                    } else {
                        try {
                            const newCat = await createArticleCategory({
                                nameEL: cat.nameEL, nameEN: cat.nameEN || "",
                                slug: cat.nameEL.toLowerCase().replace(/ /g, '-')
                            }) as any
                            currentCats.push(newCat)
                            mappedCategories.push(newCat)
                        } catch (e) { console.error(e) }
                    }
                }
            }
            setAllCategories(currentCats)
            setFormData(prev => ({
                ...prev,
                titleEN: d.titleEN || prev.titleEN,
                shortDescriptionEL: d.shortDescriptionEL || prev.shortDescriptionEL,
                shortDescriptionEN: d.shortDescriptionEN || prev.shortDescriptionEN,
                descriptionEL: d.descriptionEL || prev.descriptionEL,
                descriptionEN: d.descriptionEN || prev.descriptionEN,
                metaTitleEL: d.metaTitleEL || prev.metaTitleEL,
                metaTitleEN: d.metaTitleEN || prev.metaTitleEN,
                metaDescriptionEL: d.metaDescriptionEL || prev.metaDescriptionEL,
                metaDescriptionEN: d.metaDescriptionEN || prev.metaDescriptionEN,
                keywordsEL: d.keywordsEL || prev.keywordsEL,
                keywordsEN: d.keywordsEN || prev.keywordsEN,
                categories: mappedCategories,
                slug: d.slug || prev.slug || formData.titleEL.toLowerCase().replace(/[^a-z0-9α-ωάέήίόύώ]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '')
            }))
            toast.success("Το πρόχειρο άρθρο δημιουργήθηκε", { id: tid })
        } catch (error: any) {
            toast.error(error.message, { id: tid })
        } finally {
            setIsGenerating(false)
        }
    }

    const handleMediaUpload = async (files: FileList | null, article: Article) => {
        if (!files || files.length === 0) return
        const tid = toast.loading("Μεταφόρτωση αρχείων...")
        try {
            let currentMedia = [...article.media]
            for (let i = 0; i < files.length; i++) {
                const fData = new FormData()
                fData.append("file", files[i])
                const res = await fetch("/api/admin/articles/upload", { method: "POST", body: fData })
                const d = await res.json()
                if (!res.ok) throw new Error(d.error)
                currentMedia.push({ id: `new_${Date.now()}_${i}`, url: d.url, type: d.type, order: currentMedia.length })
            }
            const updated = await updateArticle(article.id, { ...article, media: currentMedia })
            setData(data.map(item => item.id === updated.id ? updated as any : item))
            toast.success("Η βιβλιοθήκη ενημερώθηκε", { id: tid })
        } catch (error: any) {
            toast.error(error.message, { id: tid })
        }
    }

    // ─── Columns ──────────────────────────────────────────────────────────────

    const columns: ColumnDef<Article>[] = [
        {
            id: "drag",
            header: "",
            cell: () => <GripVertical className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />,
            size: 40
        },
        {
            accessorKey: "featureImage",
            header: "",
            cell: ({ row }) => (
                <div className="w-9 h-9 rounded-lg overflow-hidden border border-border bg-muted shrink-0 flex items-center justify-center">
                    {row.original.featureImage
                        ? <img src={row.original.featureImage} className="w-full h-full object-cover" />
                        : <ImageIcon className="w-3.5 h-3.5 text-muted-foreground" />
                    }
                </div>
            ),
            size: 52
        },
        {
            accessorKey: "titleEL",
            header: ({ column }) => (
                <button
                    onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
                    className="flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
                >
                    Τίτλος Άρθρου
                </button>
            ),
            cell: ({ row }) => (
                <div className="flex flex-col">
                    <span className="font-semibold text-sm text-foreground leading-tight">{row.original.titleEL}</span>
                    <span className="text-[length:var(--text-2xs)] font-mono text-muted-foreground truncate max-w-[11.25rem] mt-0.5">/{row.original.slug}</span>
                </div>
            )
        },
        {
            id: "categories",
            header: () => <span className="text-xs font-semibold text-muted-foreground">Κατηγορία</span>,
            cell: ({ row }) => {
                const cats = row.original.categories
                if (!cats || cats.length === 0) {
                    return <span className="text-xs text-muted-foreground">—</span>
                }
                return (
                    <div className="flex flex-wrap gap-1">
                        {cats.slice(0, 2).map(c => (
                            <span key={c.id} className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-primary/10 text-primary border border-primary/30">
                                <Tag className="w-2.5 h-2.5 shrink-0" />
                                {c.nameEL}
                            </span>
                        ))}
                        {cats.length > 2 && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[length:var(--text-2xs)] font-semibold bg-muted text-muted-foreground border border-border">
                                +{cats.length - 2}
                            </span>
                        )}
                    </div>
                )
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
                            <Layout className="w-3.5 h-3.5 mr-2 text-primary" /> Επεξεργασία
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => window.open(`/blog/${row.original.slug}`, '_blank')} className="text-sm">
                            <ExternalLink className="w-3.5 h-3.5 mr-2" /> Προβολή
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-red-500 text-sm" onClick={async () => {
                            if (confirm("Οριστική διαγραφή αυτού του άρθρου;")) {
                                await deleteArticle(row.original.id)
                                setData(data.filter(d => d.id !== row.original.id))
                                toast.success("Το άρθρο διαγράφηκε")
                            }
                        }}>
                            <Trash2 className="w-3.5 h-3.5 mr-2" /> Διαγραφή
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            )
        }
    ]

    // ─── Expanded row ─────────────────────────────────────────────────────────

    const renderExpandedRow = (article: Article) => (
        <div className="mx-4 mb-3 mt-1 rounded-lg border border-border bg-muted overflow-hidden">
            <Tabs defaultValue="overview">
                <div className="px-4 pt-3 pb-0 bg-muted border-b border-border">
                    <TabsList className="bg-transparent p-0 h-8 rounded-none border-0 gap-1">
                        <TabsTrigger value="overview" className="data-[state=active]:bg-white data-[state=active]:border-border data-[state=active]:shadow-sm text-xs font-semibold text-muted-foreground px-4 h-7 rounded border border-transparent transition-all">
                            Επισκόπηση
                        </TabsTrigger>
                        <TabsTrigger value="media" className="data-[state=active]:bg-white data-[state=active]:border-border data-[state=active]:shadow-sm text-xs font-semibold text-muted-foreground px-4 h-7 rounded border border-transparent transition-all">
                            Βιβλιοθήκη Μέσων
                        </TabsTrigger>
                    </TabsList>
                </div>

                <TabsContent value="overview" className="m-0">
                    <div className="grid grid-cols-1 md:grid-cols-2 divide-x divide-border">
                        <div className="p-4 space-y-2 bg-white">
                            <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground">Σύντομη Περίληψη (Ελληνικά)</p>
                            <p className="text-sm leading-relaxed text-muted-foreground italic">
                                "{article.shortDescriptionEL || "Δεν υπάρχει ακόμα περιγραφή."}"
                            </p>
                        </div>
                        <div className="grid grid-cols-2 divide-x divide-border">
                            <div className="p-4 space-y-2 bg-white">
                                <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground">Κατηγορίες</p>
                                <div className="flex flex-wrap gap-1.5 mt-1">
                                    {article.categories.map(c => (
                                        <span key={c.id} className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-primary/10 text-primary border border-primary/30">
                                            {c.nameEL}
                                        </span>
                                    ))}
                                    {article.categories.length === 0 && (
                                        <span className="text-xs text-muted-foreground">Χωρίς κατηγορία</span>
                                    )}
                                </div>
                            </div>
                            <div className="p-4 space-y-2 bg-white">
                                <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground">Υγεία SEO</p>
                                <div className="mt-1 flex items-center gap-2">
                                    <div className={`w-2.5 h-2.5 rounded-full ${article.metaTitleEL && article.metaDescriptionEL ? 'bg-emerald-500' : 'bg-amber-400'}`} />
                                    <span className="text-xs font-semibold text-foreground">
                                        {article.metaTitleEL && article.metaDescriptionEL ? 'Βελτιστοποιημένο' : 'Χρειάζεται προσοχή'}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </TabsContent>

                <TabsContent value="media" className="m-0 animate-in fade-in duration-500">
                    <div className="p-4 bg-white">
                        <div className="flex justify-between items-center mb-3">
                            <div>
                                <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground">Βιβλιοθήκη Μέσων</p>
                                <p className="text-xs text-muted-foreground mt-0.5">Σύρετε για αναδιάταξη. Η πρώτη εικόνα γίνεται εξώφυλλο.</p>
                            </div>
                            <Label className="cursor-pointer inline-flex items-center gap-1.5 h-8 px-3 text-xs font-semibold bg-primary hover:bg-primary/90 text-white rounded shadow-[0_1px_2px_rgba(0,0,0,0.1),0_2px_4px_rgba(0,120,212,0.25)] active:scale-95 transition-all">
                                <Plus className="w-3.5 h-3.5" /> Προσθήκη Αρχείων
                                <input type="file" className="hidden" multiple accept="image/*,video/*" onChange={e => handleMediaUpload(e.target.files, article)} />
                            </Label>
                        </div>
                        <div className="grid grid-cols-1 gap-0 max-w-3xl">
                            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={e => {
                                const { active, over } = e
                                if (active.id !== over?.id) {
                                    const oldIndex = article.media.findIndex(i => (i.id || i.url) === active.id)
                                    const newIndex = article.media.findIndex(i => (i.id || i.url) === over?.id)
                                    const newMediaList = arrayMove(article.media, oldIndex, newIndex)
                                    updateArticle(article.id, { ...article, media: newMediaList }).then(updated => {
                                        setData(data.map(item => item.id === updated.id ? updated as any : item))
                                    })
                                }
                            }}>
                                <SortableContext items={article.media.map(m => m.id || m.url)} strategy={verticalListSortingStrategy}>
                                    {article.media.map(m => (
                                        <MediaSortableItem
                                            key={m.id || m.url} item={m} isCover={article.featureImage === m.url}
                                            onDelete={async (id) => {
                                                if (confirm("Αφαίρεση αυτού του αρχείου;")) {
                                                    const updated = await updateArticle(article.id, { ...article, media: article.media.filter(x => (x.id || x.url) !== id) })
                                                    setData(data.map(item => item.id === updated.id ? updated as any : item))
                                                }
                                            }}
                                            onSetCover={async () => {
                                                const updated = await updateArticle(article.id, { ...article, featureImage: m.url })
                                                setData(data.map(item => item.id === updated.id ? updated as any : item))
                                                toast.success("Η εικόνα εξωφύλλου ενημερώθηκε")
                                            }}
                                        />
                                    ))}
                                    {article.media.length === 0 && (
                                        <div className="border border-dashed border-input rounded-lg p-6 flex flex-col items-center justify-center text-muted-foreground gap-2">
                                            <ImageIcon className="w-8 h-8 opacity-30" />
                                            <p className="text-xs font-semibold">Δεν υπάρχουν αρχεία στη βιβλιοθήκη.</p>
                                        </div>
                                    )}
                                </SortableContext>
                            </DndContext>
                        </div>
                    </div>
                </TabsContent>
            </Tabs>
        </div>
    )

    if (!isMounted) return null

    return (
        <div className="space-y-4">
            <GenericDataTable
                columns={columns} data={data}
                searchPlaceholder="Αναζήτηση με τίτλο..." searchColumn="titleEL"
                onAddClick={() => openEdit()} addButtonLabel="Νέο Άρθρο"
                isSortable={true} rowIdKey="id" onReorder={handleReorder}
                renderExpandedRow={renderExpandedRow}
            />

            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent className="max-w-4xl p-0 overflow-hidden rounded-xl shadow-[0_8px_24px_rgba(0,0,0,0.12),0_2px_6px_rgba(0,0,0,0.08)]">

                    {/* ── Dialog Header ─────────────────────────────────────── */}
                    <DialogHeader className="px-5 py-4 border-b border-border bg-white">
                        <div className="flex justify-between items-center">
                            <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-lg bg-primary/10 border border-primary/30 flex items-center justify-center shrink-0">
                                    <FileText className="w-4 h-4 text-primary" />
                                </div>
                                <div>
                                    <DialogTitle className="text-sm font-bold text-foreground">
                                        {editingArticle ? 'Επεξεργασία Άρθρου' : 'Νέο Άρθρο'}
                                    </DialogTitle>
                                    <DialogDescription className="text-xs text-muted-foreground">
                                        {editingArticle ? editingArticle.titleEL : 'Σύνταξη και βελτιστοποίηση άρθρων blog με AI.'}
                                    </DialogDescription>
                                </div>
                            </div>
                            <Button
                                size="sm"
                                onClick={handleGenerateArticle}
                                disabled={isGenerating}
                                className="bg-primary hover:bg-primary/90 h-8 px-4 text-xs font-semibold rounded shadow-[0_1px_2px_rgba(0,0,0,0.1),0_2px_4px_rgba(0,120,212,0.25)] active:scale-95"
                            >
                                {isGenerating
                                    ? <RefreshCcw className="w-3.5 h-3.5 animate-spin mr-1.5" />
                                    : <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                                }
                                Αυτόματη Συμπλήρωση
                            </Button>
                        </div>
                    </DialogHeader>

                    {/* ── Dialog Body ───────────────────────────────────────── */}
                    <div className="bg-muted px-5 py-4 max-h-[75vh] overflow-y-auto">
                        <Tabs defaultValue="el">
                            {/* Tab bar */}
                            <TabsList className="bg-white border border-border p-1 h-8 rounded mb-4 w-fit gap-0.5">
                                <TabsTrigger value="el" className="data-[state=active]:bg-muted data-[state=active]:text-foreground text-xs font-semibold text-muted-foreground px-3 h-6 rounded transition-all">
                                    ΕΛ
                                </TabsTrigger>
                                <TabsTrigger value="en" className="data-[state=active]:bg-muted data-[state=active]:text-foreground text-xs font-semibold text-muted-foreground px-3 h-6 rounded transition-all">
                                    EN
                                </TabsTrigger>
                                <TabsTrigger value="seo" className="data-[state=active]:bg-muted data-[state=active]:text-foreground text-xs font-semibold text-muted-foreground px-3 h-6 rounded transition-all">
                                    SEO
                                </TabsTrigger>
                                <TabsTrigger value="settings" className="data-[state=active]:bg-muted data-[state=active]:text-foreground text-xs font-semibold text-muted-foreground px-3 h-6 rounded transition-all">
                                    Ρυθμίσεις
                                </TabsTrigger>
                            </TabsList>

                            {/* ── EL tab ──────────────────────────────────────── */}
                            <TabsContent value="el" className="space-y-3 animate-in fade-in duration-300 mt-0">
                                <div className="bg-white border border-border rounded-lg p-4 space-y-3">
                                    <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground mb-3">Ελληνικά</p>
                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-semibold text-muted-foreground">
                                            Τίτλος <span className="text-red-500">*</span>
                                        </Label>
                                        <Input
                                            className="h-9 rounded border-input focus-visible:ring-primary text-sm"
                                            placeholder="Πως να αναβαθμίσετε την ιστοσελίδα σας..."
                                            value={formData.titleEL}
                                            onChange={e => setFormData({ ...formData, titleEL: e.target.value })}
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-semibold text-muted-foreground">Σύντομη Περιγραφή</Label>
                                        <Textarea
                                            className="rounded border-input focus-visible:ring-primary text-sm min-h-[5rem]"
                                            placeholder="Μια σύντομη περίληψη για τα social media και την αρχική σελίδα..."
                                            value={formData.shortDescriptionEL}
                                            onChange={e => setFormData({ ...formData, shortDescriptionEL: e.target.value })}
                                        />
                                    </div>
                                </div>
                                <div className="bg-white border border-border rounded-lg p-4 space-y-3">
                                    <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground mb-3">Πλήρες Κείμενο</p>
                                    <Textarea
                                        className="rounded border-input focus-visible:ring-primary text-sm min-h-[17.5rem]"
                                        placeholder="Γράψτε το περιεχόμενο σας εδώ..."
                                        value={formData.descriptionEL}
                                        onChange={e => setFormData({ ...formData, descriptionEL: e.target.value })}
                                    />
                                </div>
                                <div className="bg-white border border-border rounded-lg p-4 space-y-3">
                                    <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground mb-3">URL</p>
                                    <div className="relative">
                                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-mono text-xs">/blog/</span>
                                        <Input
                                            className="h-9 rounded border-input focus-visible:ring-primary text-sm pl-[52px] font-mono text-primary"
                                            value={formData.slug}
                                            onChange={e => setFormData({ ...formData, slug: e.target.value })}
                                        />
                                    </div>
                                </div>
                            </TabsContent>

                            {/* ── EN tab ──────────────────────────────────────── */}
                            <TabsContent value="en" className="space-y-3 animate-in fade-in duration-300 mt-0">
                                <div className="bg-white border border-border rounded-lg p-4 space-y-3">
                                    <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground mb-3">English</p>
                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-semibold text-muted-foreground flex justify-between items-center">
                                            Τίτλος (EN)
                                            <button
                                                onClick={() => translateField(formData.titleEL, "titleEN")}
                                                className="text-primary hover:text-primary/90 text-xs font-semibold transition-colors flex items-center gap-1"
                                            >
                                                <Wand2 className="w-3 h-3" /> Αυτόματη Μετάφραση
                                            </button>
                                        </Label>
                                        <Input
                                            className="h-9 rounded border-input focus-visible:ring-primary text-sm"
                                            placeholder="How to upgrade your website..."
                                            value={formData.titleEN}
                                            onChange={e => setFormData({ ...formData, titleEN: e.target.value })}
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-semibold text-muted-foreground flex justify-between items-center">
                                            Σύντομη Περιγραφή (EN)
                                            <button
                                                onClick={() => translateField(formData.shortDescriptionEL, "shortDescriptionEN")}
                                                className="text-primary hover:text-primary/90 text-xs font-semibold transition-colors flex items-center gap-1"
                                            >
                                                <Wand2 className="w-3 h-3" /> Αυτόματη Μετάφραση
                                            </button>
                                        </Label>
                                        <Textarea
                                            className="rounded border-input focus-visible:ring-primary text-sm min-h-[5rem]"
                                            placeholder="A short summary for social media and the homepage..."
                                            value={formData.shortDescriptionEN}
                                            onChange={e => setFormData({ ...formData, shortDescriptionEN: e.target.value })}
                                        />
                                    </div>
                                </div>
                                <div className="bg-white border border-border rounded-lg p-4 space-y-3">
                                    <Label className="text-xs font-semibold text-muted-foreground flex justify-between items-center">
                                        Πλήρες Άρθρο (EN)
                                        <button
                                            onClick={() => translateField(formData.descriptionEL, "descriptionEN")}
                                            className="text-primary hover:text-primary/90 text-xs font-semibold transition-colors flex items-center gap-1"
                                        >
                                            <Wand2 className="w-3 h-3" /> Εφαρμογή AI Μετάφρασης
                                        </button>
                                    </Label>
                                    <Textarea
                                        className="rounded border-input focus-visible:ring-primary text-sm min-h-[17.5rem]"
                                        placeholder="Write your content here..."
                                        value={formData.descriptionEN}
                                        onChange={e => setFormData({ ...formData, descriptionEN: e.target.value })}
                                    />
                                </div>
                            </TabsContent>

                            {/* ── SEO tab ─────────────────────────────────────── */}
                            <TabsContent value="seo" className="space-y-3 animate-in fade-in duration-300 mt-0">
                                <div className="bg-white border border-border rounded-lg p-4 space-y-3">
                                    <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground mb-3">Τίτλοι Meta</p>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-semibold text-muted-foreground">Meta Title (ΕΛ)</Label>
                                            <Input
                                                className="h-9 rounded border-input focus-visible:ring-primary text-sm"
                                                value={formData.metaTitleEL}
                                                onChange={e => setFormData({ ...formData, metaTitleEL: e.target.value })}
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-semibold text-muted-foreground">Meta Title (EN)</Label>
                                            <Input
                                                className="h-9 rounded border-input focus-visible:ring-primary text-sm"
                                                value={formData.metaTitleEN}
                                                onChange={e => setFormData({ ...formData, metaTitleEN: e.target.value })}
                                            />
                                        </div>
                                    </div>
                                </div>
                                <div className="bg-white border border-border rounded-lg p-4 space-y-3">
                                    <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground mb-3">Περιγραφές Meta</p>
                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-semibold text-muted-foreground">Meta Description (ΕΛ)</Label>
                                        <Textarea
                                            className="rounded border-input focus-visible:ring-primary text-sm min-h-[5rem]"
                                            value={formData.metaDescriptionEL}
                                            onChange={e => setFormData({ ...formData, metaDescriptionEL: e.target.value })}
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-semibold text-muted-foreground">Meta Description (EN)</Label>
                                        <Textarea
                                            className="rounded border-input focus-visible:ring-primary text-sm min-h-[5rem]"
                                            value={formData.metaDescriptionEN}
                                            onChange={e => setFormData({ ...formData, metaDescriptionEN: e.target.value })}
                                        />
                                    </div>
                                </div>
                                <div className="bg-white border border-border rounded-lg p-4 space-y-3">
                                    <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground mb-3">Λέξεις-Κλειδιά</p>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-semibold text-muted-foreground">Keywords (ΕΛ)</Label>
                                            <Input
                                                className="h-9 rounded border-input focus-visible:ring-primary text-sm"
                                                placeholder="λέξεις, κλειδιά"
                                                value={formData.keywordsEL}
                                                onChange={e => setFormData({ ...formData, keywordsEL: e.target.value })}
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-semibold text-muted-foreground">Keywords (EN)</Label>
                                            <Input
                                                className="h-9 rounded border-input focus-visible:ring-primary text-sm"
                                                placeholder="comma, separated, keywords"
                                                value={formData.keywordsEN}
                                                onChange={e => setFormData({ ...formData, keywordsEN: e.target.value })}
                                            />
                                        </div>
                                    </div>
                                </div>
                            </TabsContent>

                            {/* ── Settings tab ────────────────────────────────── */}
                            <TabsContent value="settings" className="space-y-3 animate-in fade-in duration-300 mt-0">
                                {/* Feature image */}
                                <div className="bg-white border border-border rounded-lg p-4 space-y-3">
                                    <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground mb-3">Κύρια Εικόνα</p>
                                    <div className="flex items-start gap-4">
                                        <button
                                            type="button"
                                            onClick={() => setMediaPickerOpen(true)}
                                            title="Επιλογή από τη βιβλιοθήκη"
                                            className="group relative w-20 h-20 rounded-lg bg-muted border border-border flex items-center justify-center shrink-0 overflow-hidden hover:border-primary transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                        >
                                            {formData.featureImage
                                                ? <img src={formData.featureImage} alt="" className="w-full h-full object-cover" />
                                                : <ImageIcon className="w-6 h-6 text-muted-foreground" />
                                            }
                                            <span className="absolute inset-0 hidden group-hover:flex items-center justify-center bg-black/45 text-white text-[length:var(--text-2xs)] font-semibold">
                                                Αλλαγή
                                            </span>
                                        </button>
                                        <div className="flex-1 space-y-2">
                                            <div className="flex flex-wrap gap-2">
                                                <Button
                                                    type="button"
                                                    onClick={() => setMediaPickerOpen(true)}
                                                    className="h-8 px-3 text-xs font-semibold bg-primary hover:bg-primary/90 text-white rounded"
                                                >
                                                    <ImageIcon className="w-3.5 h-3.5 mr-1.5" />
                                                    Βιβλιοθήκη / Μεταφόρτωση
                                                </Button>
                                                {formData.featureImage && (
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        onClick={() => setFormData({ ...formData, featureImage: "" })}
                                                        className="h-8 px-3 text-xs text-muted-foreground"
                                                    >
                                                        Αφαίρεση
                                                    </Button>
                                                )}
                                            </div>
                                            <Label className="text-xs font-semibold text-muted-foreground">URL Εικόνας</Label>
                                            <Input
                                                className="h-9 rounded border-input focus-visible:ring-primary text-sm font-mono text-primary"
                                                placeholder="https://cdn.dgsoft.gr/..."
                                                value={formData.featureImage}
                                                onChange={e => setFormData({ ...formData, featureImage: e.target.value })}
                                            />
                                        </div>
                                    </div>

                                    <MediaPicker
                                        open={mediaPickerOpen}
                                        onOpenChange={setMediaPickerOpen}
                                        currentUrl={formData.featureImage}
                                        defaultFolder="articles"
                                        uploadEndpoint="/api/admin/articles/upload"
                                        onSelect={url => setFormData({ ...formData, featureImage: url })}
                                    />
                                </div>

                                {/* Visibility */}
                                <div className="bg-white border border-border rounded-lg p-4 flex items-center justify-between">
                                    <div className="flex flex-col gap-0.5">
                                        <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground mb-1">Ορατότητα</p>
                                        <Label className="text-xs font-semibold text-muted-foreground">Κατάσταση Ορατότητας</Label>
                                        <p className="text-xs text-muted-foreground">Ελέγξτε αν το άρθρο είναι ορατό στους επισκέπτες.</p>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <span className={`text-xs font-semibold transition-colors ${formData.published ? 'text-emerald-600' : 'text-muted-foreground'}`}>
                                            {formData.published ? 'Δημοσιευμένο' : 'Πρόχειρο'}
                                        </span>
                                        <Switch
                                            checked={formData.published}
                                            onCheckedChange={v => setFormData({ ...formData, published: v })}
                                            className="data-[state=checked]:bg-emerald-500 scale-90"
                                        />
                                    </div>
                                </div>
                            </TabsContent>
                        </Tabs>
                    </div>

                    {/* ── Dialog Footer ─────────────────────────────────────── */}
                    <div className="px-5 py-3 border-t border-border bg-white flex justify-end gap-2">
                        <Button variant="ghost" onClick={() => setIsDialogOpen(false)} className="h-8 px-4 text-xs font-semibold text-muted-foreground hover:bg-border hover:text-foreground rounded">
                            Ακύρωση
                        </Button>
                        <Button
                            onClick={handleSave}
                            disabled={isSaving}
                            className="h-8 px-5 text-xs font-semibold bg-primary hover:bg-primary/90 text-white rounded shadow-[0_1px_2px_rgba(0,0,0,0.1),0_2px_4px_rgba(0,120,212,0.25)] transition-colors active:scale-95"
                        >
                            {isSaving
                                ? <><RefreshCcw className="w-3 h-3 animate-spin mr-1.5" />Αποθήκευση…</>
                                : editingArticle ? "Αποθήκευση" : "Δημοσίευση"
                            }
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    )
}
