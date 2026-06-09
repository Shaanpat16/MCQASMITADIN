import Link from "next/link"
import { redirect } from "next/navigation"

import { LogoutButton } from "@/components/admin/LogoutButton"
import { getAdminSession } from "@/lib/admin-auth"
import { cn } from "@/lib/utils"

const navLinks = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/questions", label: "Questions" },
  { href: "/admin/results", label: "Results" },
]

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await getAdminSession()
  if (!session) redirect("/admin/login")

  return (
    <div className="admin-shell min-h-svh">
      <header className="sticky top-0 z-30 border-b border-foreground/10 bg-card/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link
            href="/admin"
            className="shrink-0 text-lg font-bold tracking-tight"
          >
            <span className="sm:hidden">Q&A Admin</span>
            <span className="hidden sm:inline">Convention Q&A</span>
          </Link>
          <nav className="flex items-center gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-sm font-medium text-foreground/70 transition-colors hover:bg-accent hover:text-foreground"
                )}
              >
                {link.label}
              </Link>
            ))}
            <div className="ml-2 border-l border-foreground/10 pl-2">
              <LogoutButton />
            </div>
          </nav>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </div>
    </div>
  )
}
