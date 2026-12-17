import {
  BarChart3, Briefcase, Building, CalendarDays, Camera, ClipboardList, Coins, Cookie, Download, FileCode2, FileText, FolderKanban, Globe, Home,
  LayoutDashboard, LayoutTemplate, List, Mail, MapPin, MapPinned, Newspaper, PanelBottom, Plug, Scale, Send, Settings, Shield, Tags, UserPlus, Users, UserCog, Wand2, Wrench, type LucideIcon,
} from "lucide-react"

export type NavItem = { title: string; url: string; icon: LucideIcon }
export type NavGroup = { title: string; icon: LucideIcon; items: NavItem[] }

export const NAV_TOP: NavItem[] = [
  { title: "Πίνακας Ελέγχου", url: "/admin/dashboard", icon: LayoutDashboard },
  { title: "Πελάτες", url: "/admin/customers", icon: Users },
]

/** One group is open at a time, so the menu always fits the height of the window. Keep every group under ten items. */
export const NAV_GROUPS: NavGroup[] = [
  { title: "Ιστοσελίδα", icon: Globe, items: [
    { title: "Αρχική Σελίδα", url: "/admin/first-page", icon: Home },
    { title: "Υποσέλιδο", url: "/admin/footer", icon: PanelBottom },
    { title: "Άρθρα", url: "/admin/articles", icon: FileText },
    { title: "Υπηρεσίες", url: "/admin/services", icon: Wrench },
    { title: "Έργα", url: "/admin/works", icon: FolderKanban },
    { title: "Σελίδα Ariadni", url: "/admin/ariadni", icon: Plug },
    { title: "Λήψεις", url: "/admin/downloads", icon: Download },
    { title: "Τοποθεσίες", url: "/admin/locations", icon: MapPin },
  ] },
  { title: "Ενημερωτικό Δελτίο", icon: Newspaper, items: [
    { title: "Οδηγός Δημιουργίας", url: "/admin/newsletter/wizard", icon: Wand2 },
    { title: "Εκστρατείες", url: "/admin/newsletter/campaigns", icon: Send },
    { title: "Αναφορές", url: "/admin/newsletter/reports", icon: BarChart3 },
    { title: "Πρότυπα Email", url: "/admin/newsletter/templates", icon: LayoutTemplate },
    { title: "Βασικά Πρότυπα", url: "/admin/newsletter/base-templates", icon: FileCode2 },
    { title: "Γκαλερί Μέσων", url: "/admin/newsletter/media", icon: Camera },
    { title: "Λίστες ΕΕ", url: "/admin/newsletter/eu-lists", icon: List },
    { title: "Εταιρείες Αποστολής", url: "/admin/newsletter/companies", icon: Building },
    { title: "Εγγραφές", url: "/admin/newsletter/subscribers", icon: UserPlus },
  ] },
  { title: "Προγράμματα ΕΕ", icon: Coins, items: [
    { title: "Αιτήματα AI SKILLS", url: "/admin/eu-programs/ai-skills", icon: ClipboardList },
    { title: "Προγράμματα", url: "/admin/eu-programs", icon: Briefcase },
    { title: "Περιφέρειες", url: "/admin/eu-programs/periferies", icon: Globe },
    { title: "Διευθύνσεις", url: "/admin/eu-programs/address-mapping", icon: MapPinned },
    { title: "ΚΑΔ", url: "/admin/eu-programs/kads", icon: Tags },
    { title: "Είδη δαπανών", url: "/admin/eu-programs/expense-categories", icon: List },
    { title: "Όρια δαπανών", url: "/admin/eu-programs/expense-limits", icon: Scale },
  ] },
  { title: "Ομάδα", icon: Users, items: [
    { title: "Ημερολόγιο Ομάδας", url: "/admin/teams-calendar", icon: CalendarDays },
    { title: "Αποστολή Email", url: "/admin/email", icon: Mail },
    { title: "Καριέρα", url: "/admin/careers", icon: Briefcase },
    { title: "Αιτήσεις CV", url: "/admin/cv-applications", icon: FileText },
  ] },
  { title: "Νομικά Κείμενα", icon: Shield, items: [
    { title: "Πολιτική Απορρήτου", url: "/admin/legal/privacy-policy", icon: Shield },
    { title: "Πολιτική Cookies", url: "/admin/legal/cookie-policy", icon: Cookie },
    { title: "Όροι Χρήσης", url: "/admin/legal/terms", icon: FileText },
  ] },
  { title: "Σύστημα", icon: Settings, items: [
    { title: "Χρήστες", url: "/admin/users", icon: UserCog },
    { title: "Σύνδεση SoftOne", url: "/admin/softone", icon: Plug },
    { title: "Ρυθμίσεις", url: "/admin/settings", icon: Settings },
  ] },
]

/** The longest address that matches wins: /eu-programs/kads is not "Προγράμματα". */
export function findNav(path: string): { item?: NavItem; group?: NavGroup } {
  const all = [...NAV_TOP.map((item) => ({ item, group: undefined })), ...NAV_GROUPS.flatMap((group) => group.items.map((item) => ({ item, group })))]
  return all.filter(({ item }) => path === item.url || path.startsWith(item.url + "/")).sort((a, b) => b.item.url.length - a.item.url.length)[0] ?? {}
}
