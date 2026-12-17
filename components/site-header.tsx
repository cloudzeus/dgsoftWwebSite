"use client"

import { usePathname } from "next/navigation"
import { ChevronRight, ExternalLink } from "lucide-react"
import { findNav } from "@/components/admin-nav"
import { SidebarTrigger } from "@/components/ui/sidebar"

export function SiteHeader() {
  const { item, group } = findNav(usePathname())
  return (
    <header className="sticky top-0 z-20 flex h-12 shrink-0 items-center gap-2 border-b border-border bg-card px-3 lg:h-11 lg:px-4">
      <SidebarTrigger className="h-11 w-11 text-foreground lg:h-8 lg:w-8" />
      <nav aria-label="Θέση" className="flex min-w-0 items-center gap-1.5 text-sm">
        {group && <><span className="truncate text-muted-foreground max-sm:hidden">{group.title}</span><ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground max-sm:hidden" aria-hidden="true" /></>}
        <span className="truncate font-semibold">{item?.title ?? "Διαχείριση"}</span>
      </nav>
      <a href="/" target="_blank" className="ml-auto inline-flex h-11 shrink-0 items-center gap-1.5 rounded-md px-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:h-8"><ExternalLink className="h-4 w-4" aria-hidden="true" />dgsoft.gr</a>
    </header>
  )
}
