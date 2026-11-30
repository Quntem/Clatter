"use client"

import { trpc } from "@/lib/trpc"
import { skipToken } from "@tanstack/react-query"
import { cn } from "@workspace/ui/lib/utils"
import { usePathname } from "next/navigation"
import { useEffect, useLayoutEffect, useRef, useState } from "react"

import "./splash.css"
import { logTiming } from "@/lib/debug"

let splashEpoch: number | null = null
const splashPhase = () =>
  splashEpoch === null ? 0 : (performance.now() - splashEpoch) % 1800

export function SplashScreen({ visible }: { visible: boolean }) {
  const [mounted, setMounted] = useState(true)
  const rootRef = useRef<HTMLDivElement>(null)
  const [phase] = useState(splashPhase)

  useLayoutEffect(() => {
    if (splashEpoch !== null) return
    const running = rootRef.current?.getAnimations({ subtree: true })[0]
    splashEpoch = performance.now() - Number(running?.currentTime ?? 0)
  }, [])

  useEffect(() => {
    if (visible) {
      setMounted(true)
      return
    }
    const timeout = setTimeout(() => setMounted(false), 300)
    return () => clearTimeout(timeout)
  }, [visible])

  if (!mounted) return null

  return (
    <div
      ref={rootRef}
      className={cn(
        "fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-background transition-opacity duration-300",
        visible ? "opacity-100" : "pointer-events-none opacity-0"
      )}
    >
      <div className="relative flex items-center justify-center">
        <div
          className="clatter-splash-turn relative"
          style={{ animationDelay: `-${phase}ms` }}
        >
          <img
            className="clatter-splash-pulse"
            style={{ animationDelay: `-${phase}ms` }}
            src={"/home/icon/regular_64x64.png"}
            height={64}
            width={64}
          />
        </div>
      </div>
    </div>
  )
}

export function ClientSplash() {
  const pathname = usePathname()
  const slug = pathname.split("/")[2]
  const [done, setDone] = useState(false)
  const [minElapsed, setMinElapsed] = useState(false)

  const workspaces = trpc.workspace.list.useQuery()
  const workspace = trpc.workspace.get.useQuery(
    slug && !done ? { slug } : skipToken,
    { staleTime: 30000 }
  )

  useEffect(() => {
    const timeout = setTimeout(() => setMinElapsed(true), 600)
    return () => clearTimeout(timeout)
  }, [])

  const dataReady = !workspaces.isPending && (!slug || !workspace.isPending)
  useEffect(() => {
    if (minElapsed && dataReady && !done) {
      setDone(true)
      logTiming(
        "App ready",
        performance.now(),
        "since page load, including 600ms of minimum splash time"
      )
    }
  }, [minElapsed, dataReady, done])

  return <SplashScreen visible={!done} />
}
