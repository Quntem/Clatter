"use client"
import { AuthProvider } from "@/lib/auth"
import { trpc } from "@/lib/trpc"
import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { SidebarProvider } from "@workspace/ui/components/sidebar"
import { BuildingComplexIcon, XIcon } from "lucide-react"
import React from "react"
import { usePathname, useRouter } from "next/navigation"

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <AuthProvider>
      <SidebarProvider className="flex h-full w-full">
        <AdminLayoutContent>{children}</AdminLayoutContent>
      </SidebarProvider>
    </AuthProvider>
  )
}

function AdminLayoutContent({ children }: { children: React.ReactNode }) {
  const workspaceList = trpc.workspace.list.useQuery()
  const pathname = usePathname()
  const router = useRouter()
  const selectedWorkspaceSlug = pathname.match(/^\/developer\/([^/]+)/)?.[1]
  const selectedWorkspace = workspaceList.data?.find(
    (item) => item.workspace.slug === selectedWorkspaceSlug
  )?.workspace
  return (
    <div className="fixed top-0 left-0 flex h-dvh h-full w-dvw flex-col">
      <header className="flex h-[50px] w-full flex-row items-center border-b-1 bg-muted">
        <img
          src="/home/icon/regular_64x64.png"
          className="ml-4 h-[20px] w-[20px]"
        />
        <div className="ml-2 font-medium">Developer</div>
        <div className="flex-1" />
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button variant={"outline"} className="mr-3">
                {selectedWorkspace == null ? (
                  <>
                    <XIcon /> Select a workspace
                  </>
                ) : (
                  <>
                    {selectedWorkspace.image ? (
                      <img src={selectedWorkspace.image} />
                    ) : (
                      <BuildingComplexIcon />
                    )}
                    {selectedWorkspace.name}
                  </>
                )}
              </Button>
            }
          />
          <DropdownMenuContent className="w-auto" align="end">
            <DropdownMenuRadioGroup
              value={selectedWorkspaceSlug ?? ""}
              onValueChange={(slug) => router.push(`/developer/${slug}`)}
            >
              {workspaceList.data?.map((item) => {
                return (
                  <DropdownMenuRadioItem
                    key={item.workspace.slug}
                    value={item.workspace.slug}
                  >
                    {item.workspace.image ? (
                      <img src={item.workspace.image} />
                    ) : (
                      <BuildingComplexIcon />
                    )}
                    {item.workspace.name}
                  </DropdownMenuRadioItem>
                )
              })}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>
      {children}
    </div>
  )
}
