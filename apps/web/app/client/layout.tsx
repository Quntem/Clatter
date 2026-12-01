"use client"
import { ClientHeader } from "@/components/client/header"
import { WorkspaceSwitcherSidebar } from "@/components/client/WorkspaceSwitcher"
import React from "react"
import { SidebarProvider } from "@workspace/ui/components/sidebar"
import { AuthProvider } from "@/lib/auth"

import "./workspace-theme.css"
import { ClientSplash } from "@/components/client/SplashScreen"
import { LiveKitRoom, RoomAudioRenderer } from "@livekit/components-react"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"

export default function ClientLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const isMobile = useIsMobile()
  return (
    <AuthProvider>
      <SidebarProvider defaultOpen={false}>
        <LiveKitRoom
          serverUrl={process.env.NEXT_PUBLIC_LIVEKIT_ROOM}
          token={undefined}
        >
          <RoomAudioRenderer />
          <div className="fixed top-0 left-0 flex h-dvh w-dvw flex-col bg-background">
            <title>Client - Clatter</title>
            <ClientHeader />
            <div className="flex min-h-0 flex-1 flex-row">
              {!isMobile && <WorkspaceSwitcherSidebar />}
              {children}
            </div>
            <ClientSplash />
          </div>
        </LiveKitRoom>
      </SidebarProvider>
    </AuthProvider>
  )
}
