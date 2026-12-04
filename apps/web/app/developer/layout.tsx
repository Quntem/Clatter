"use client"
import { AuthProvider } from "@/lib/auth"
import { trpc } from "@/lib/trpc"
import { Button } from "@workspace/ui/components/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@workspace/ui/components/dropdown-menu"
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
            <SidebarProvider className="h-full w-full flex">
                <AdminLayoutContent>
                    {children}
                </AdminLayoutContent>
            </SidebarProvider>
        </AuthProvider>
    )
}

function AdminLayoutContent({children}: {children: React.ReactNode}) {
    const workspaceList = trpc.workspace.list.useQuery()
    const pathname = usePathname()
    const router = useRouter()
    const selectedWorkspaceSlug = pathname.match(/^\/developer\/([^/]+)/)?.[1]
    const selectedWorkspace = workspaceList.data?.find(
        (item) => item.workspace.slug === selectedWorkspaceSlug,
    )?.workspace
    return <div className="flex flex-col h-full fixed top-0 left-0 w-dvw h-dvh">
        <header className="h-[50px] w-full bg-muted border-b-1 flex flex-row items-center">
            <img src="/home/icon/regular_64x64.png" className="h-[20px] w-[20px] ml-4" />
            <div className="ml-2 font-medium">Developer</div>
            <div className="flex-1" />
            <DropdownMenu>
                <DropdownMenuTrigger render={<Button variant={"outline"} className="mr-3">{selectedWorkspace == null ? <><XIcon /> Select a workspace</> : <>{selectedWorkspace.image ? <img src={selectedWorkspace.image}/> : <BuildingComplexIcon />}{selectedWorkspace.name}</>}</Button>} />
                <DropdownMenuContent className="w-auto" align="end">
                    <DropdownMenuRadioGroup value={selectedWorkspaceSlug ?? ""} onValueChange={(slug) => router.push(`/developer/${slug}`)}>
                        {workspaceList.data?.map(item => {
                            return <DropdownMenuRadioItem key={item.workspace.slug} value={item.workspace.slug}>{item.workspace.image ? <img src={item.workspace.image}/> : <BuildingComplexIcon />}{item.workspace.name}</DropdownMenuRadioItem>
                        })}
                    </DropdownMenuRadioGroup>
                </DropdownMenuContent>
            </DropdownMenu>
        </header>
        {children}
    </div>
}
