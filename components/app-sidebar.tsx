"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import dynamic from "next/dynamic"
import { ChevronDown, LifeBuoy } from "lucide-react"

import { findNav, NAV_GROUPS, NAV_TOP, type NavItem } from "@/components/admin-nav"
import { SupportDialog } from "@/components/support-dialog"
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"

const NavUser = dynamic(
  () => import("@/components/nav-user").then((m) => m.NavUser),
  { ssr: false, loading: () => <div className="h-12" /> }
)

/** Rows get lower on low windows, so the menu fits without a scrollbar. */
const row = "h-[--nav-row] rounded-md py-0"

export function AppSidebar({ user, ...props }: React.ComponentProps<typeof Sidebar> & { user?: { name: string; email: string; avatar: string } }) {
  const { setOpenMobile } = useSidebar()
  const current = findNav(usePathname())
  const active = current.group?.title ?? null
  const [open, setOpen] = React.useState(active)
  // Going to a page of another group opens that group.
  const [seen, setSeen] = React.useState(active)
  if (seen !== active) { setSeen(active); setOpen(active) }

  const link = (item: NavItem, nested = false) => {
    const isActive = current.item?.url === item.url
    return (
      <SidebarMenuItem key={item.url}>
        <SidebarMenuButton asChild isActive={isActive} className={cn(row, nested && "pl-7", "data-[active=true]:bg-primary data-[active=true]:text-primary-foreground data-[active=true]:hover:bg-primary data-[active=true]:hover:text-primary-foreground")}>
          <Link href={item.url} aria-current={isActive ? "page" : undefined} onClick={() => setOpenMobile(false)}><item.icon aria-hidden="true" /><span>{item.title}</span></Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    )
  }

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <Link href="/admin/dashboard" className="flex items-center rounded-md px-2 py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="https://dgsmart.b-cdn.net/newsletter/newsletter-1773404630624-ndfw8a.webp" alt="DGSOFT, πίνακας ελέγχου" className="h-7 w-auto max-w-full object-contain object-left" />
        </Link>
      </SidebarHeader>
      <SidebarContent className="admin-nav gap-0 overflow-hidden px-2">
        <nav aria-label="Μενού διαχείρισης">
          <SidebarMenu className="gap-0.5">
            {NAV_TOP.map((item) => link(item))}
            {NAV_GROUPS.map((group) => {
              const isOpen = open === group.title
              return (
                <SidebarMenuItem key={group.title}>
                  <SidebarMenuButton type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : group.title)} className={cn(row, (isOpen || active === group.title) && "font-semibold")}>
                    <group.icon aria-hidden="true" /><span>{group.title}</span>
                    <ChevronDown aria-hidden="true" className={cn("ml-auto text-muted-foreground transition-transform motion-reduce:transition-none", isOpen && "rotate-180")} />
                  </SidebarMenuButton>
                  {isOpen && <SidebarMenu className="mt-0.5 gap-0.5">{group.items.map((item) => link(item, true))}</SidebarMenu>}
                </SidebarMenuItem>
              )
            })}
          </SidebarMenu>
        </nav>
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border">
        <SupportDialog><SidebarMenuButton className="h-8"><LifeBuoy aria-hidden="true" /><span>Υποστήριξη</span></SidebarMenuButton></SupportDialog>
        <NavUser user={user ?? { name: "Admin", email: "", avatar: "" }} />
      </SidebarFooter>
    </Sidebar>
  )
}
