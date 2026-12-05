"use client"
import { InviteUserDialog } from "@/components/client/inviteUserDialog"
import { trpc } from "@/lib/trpc"
import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@workspace/ui/components/item"
import { Separator } from "@workspace/ui/components/separator"
import {
  BookUserIcon,
  CheckIcon,
  ChevronDownIcon,
  FileIcon,
  MessageSquareIcon,
  MoreVerticalIcon,
  UserIcon,
  UserPlusIcon,
  XIcon,
} from "lucide-react"
import { use, useEffect, useMemo, useState } from "react"
import { useMembership, useReadyNavigation, useWorkspace } from "@/lib/queries"
import { usePageTitle } from "@/lib/pageTitle"
import { PresenceDot } from "@/components/client/PresenceDot"
import { presenceOrder } from "@/lib/presence"
import { RoleIcon } from "@/components/client/RoleIcon"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"

export default function ({
  params,
}: {
  params: Promise<{ workspaceslug: string }>
}) {
  const { workspaceslug } = use(params)
  const nav = useReadyNavigation()
  const workspace = useWorkspace(workspaceslug)
  usePageTitle("Editor", workspace.data?.name)
  return (
    <div className="flex h-full w-full flex-col">
      <div className="flex h-12.5 w-full flex-row items-center border-b px-2">
        <Button variant={"ghost"}>
          <FileIcon />
          Document Name
          <ChevronDownIcon />
        </Button>
        <div className="flex-1" />
      </div>
      <div className="flex-1 p-4">
        
      </div>
    </div>
  )
}
