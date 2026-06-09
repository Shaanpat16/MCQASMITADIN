"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { KeyRound } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function LoginForm({ defaultEmail }: { defaultEmail: string }) {
  const router = useRouter()
  const [email, setEmail] = useState(defaultEmail)
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setLoading(true)
    setError(null)

    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    })

    setLoading(false)

    if (!response.ok) {
      setError("Email or password is incorrect.")
      return
    }

    router.replace("/admin")
    router.refresh()
  }

  return (
    <main className="admin-shell mx-auto flex min-h-svh w-full max-w-md flex-col justify-center p-6">
      <Card className="marble overflow-hidden rounded-2xl border-0 shadow-xl">
        <CardHeader className="gap-2 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--saffron)]/15">
            <KeyRound className="h-6 w-6 text-[var(--saffron)]" />
          </div>
          <CardTitle className="text-xl text-[var(--stone-foreground)]">
            Admin Login
          </CardTitle>
          <CardDescription className="text-[var(--stone-foreground)]/60">
            Sign in to manage convention questions.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="grid gap-4" onSubmit={submit}>
            <div className="grid gap-2">
              <Label htmlFor="email" className="text-[var(--stone-foreground)]/80">
                Email
              </Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="border-[var(--stone-foreground)]/15 bg-[var(--stone-foreground)]/5 text-[var(--stone-foreground)] placeholder:text-[var(--stone-foreground)]/30"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="password" className="text-[var(--stone-foreground)]/80">
                Password
              </Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="border-[var(--stone-foreground)]/15 bg-[var(--stone-foreground)]/5 text-[var(--stone-foreground)] placeholder:text-[var(--stone-foreground)]/30"
              />
            </div>
            {error && (
              <p className="rounded-lg bg-red-500/10 p-2.5 text-center text-sm text-red-300">
                {error}
              </p>
            )}
            <Button
              type="submit"
              disabled={loading}
              className="h-11 bg-[var(--saffron)] text-[var(--stone-surface)] font-semibold hover:brightness-110"
            >
              {loading ? "Signing in..." : "Sign in"}
            </Button>
            {process.env.NODE_ENV !== "production" && (
              <p className="text-center text-xs text-[var(--stone-foreground)]/40">
                Dev fallback password: <code className="font-mono">admin</code>
              </p>
            )}
          </form>
        </CardContent>
      </Card>
    </main>
  )
}
