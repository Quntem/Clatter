"use client"

import { endNav, useDebugEnabled, useDebugEntries } from "@/lib/debug"
import { usePathname } from "next/navigation"
import { useEffect } from "react"

export function DebugOverlay() {
  const enabled = useDebugEnabled()
  const entries = useDebugEntries()
  const pathname = usePathname()
  useEffect(() => {
    endNav()
  }, [pathname])
  if (!enabled) return null
  return (
    <div className="fixed bottom-2 left-2 z-50 rounded-md bg-foreground px-2 py-1 font-mono text-xs text-background opacity-80 select-all">
      {entries.length === 0
        ? "debug: n/a"
        : entries.map((entry) => (
            <div key={entry.id}>
              {entry.label} {entry.ms}ms
              {entry.detail ? ` (${entry.detail})` : ""}
            </div>
          ))}
    </div>
  )
}
