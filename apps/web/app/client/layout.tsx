"use client"
import { ClientHeader, toElectronColor } from "@/components/client/header"
import { WorkspaceSwitcherSidebar } from "@/components/client/WorkspaceSwitcher"
import React, { useEffect, useState } from "react"
import { Suspense } from "react"
import { SidebarProvider } from "@workspace/ui/components/sidebar"
import { AuthProvider } from "@/lib/auth"

import "./workspace-theme.css"
import { ClientSplash } from "@/components/client/SplashScreen"
import { LiveKitRoom, RoomAudioRenderer } from "@livekit/components-react"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { usePathname, useSearchParams } from "next/navigation"
import "@livekit/components-styles"

function ClientLayoutContent({
  children,
}: {
  children: React.ReactNode
}) {
  const isMobile = useIsMobile()
  const pathname = usePathname()
  const standaloneRequested = useSearchParams().get("standalone") === "1"
  const [standaloneSticky, setStandaloneSticky] = useState(false)
  const isChannelPath = /^\/client\/[^/]+\/channel\/[^/]+(?:\/|$)/.test(
    pathname
  )
  useEffect(() => {
    if (standaloneRequested && isChannelPath) setStandaloneSticky(true)
    else if (!isChannelPath) setStandaloneSticky(false)
  }, [isChannelPath, standaloneRequested])
  const standaloneChannel =
    isChannelPath && (standaloneRequested || standaloneSticky)
  useEffect(() => {
    if (!standaloneChannel || !window.clatterDesktop) return

    const updateTitlebarTheme = () => {
      const header = document.querySelector<HTMLElement>(
        ".standalone-channel-header"
      )
      if (!header) return

      const styles = getComputedStyle(header)
      window.clatterDesktop?.setTitleBarTheme({
        color: toElectronColor(styles.backgroundColor),
        symbolColor: toElectronColor(styles.color),
      })
    }

    updateTitlebarTheme()
    const observer = new MutationObserver(updateTitlebarTheme)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-workspace-theme"],
    })
    return () => observer.disconnect()
  }, [pathname, standaloneChannel])
  return (
    <AuthProvider>
      <SidebarProvider defaultOpen={false}>
        <LiveKitRoom
          serverUrl={process.env.NEXT_PUBLIC_LIVEKIT_ROOM}
          token={undefined}
        >
          <RoomAudioRenderer />
          <div className="fixed inset-0 flex flex-col bg-background">
            <title>Client - Clatter</title>
            {!standaloneChannel && <ClientHeader />}
            <div className="flex min-h-0 flex-1 flex-row">
              {!standaloneChannel && !isMobile && <WorkspaceSwitcherSidebar />}
              {children}
            </div>
            {!standaloneChannel && <ClientSplash />}
          </div>
        </LiveKitRoom>
      </SidebarProvider>
    </AuthProvider>
  )
}

export default function ClientLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <Suspense fallback={<div className="fixed inset-0 bg-background" />}>
      <ClientLayoutContent>{children}</ClientLayoutContent>
    </Suspense>
  )
}
