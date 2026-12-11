"use client"
import { InviteUserDialog } from "@/components/client/inviteUserDialog"
import { trpc } from "@/lib/trpc"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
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
  ArrowLeftIcon,
  ArrowRightIcon,
  BookUserIcon,
  CheckIcon,
  ChevronDownIcon,
  FileIcon,
  FolderIcon,
  HandshakeIcon,
  HashIcon,
  InfoIcon,
  LettersIcon,
  LockIcon,
  MessageSquareIcon,
  MoreVerticalIcon,
  PencilLineIcon,
  TextIcon,
  UserIcon,
  UserPlusIcon,
  XIcon,
} from "lucide-react"
import { use, useEffect, useState } from "react"
import { useMembership, useReadyNavigation, useWorkspace } from "@/lib/queries"
import { usePageTitle } from "@/lib/pageTitle"
import { PresenceDot } from "@/components/client/PresenceDot"
import { presenceOrder } from "@/lib/presence"
import { RoleIcon } from "@/components/client/RoleIcon"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { DocumentEditor } from "@/app/client/[workspaceslug]/document/[documentid]/documenteditor-lazy"

export default function ({
  params,
}: {
  params: Promise<{ workspaceslug: string; documentid: string }>
}) {
  const { workspaceslug, documentid } = use(params)
  const workspace = useWorkspace(workspaceslug)
  usePageTitle("Editor", workspace.data?.name)
  const document = trpc.document.get.useQuery(
    { workspaceId: workspace.data?.id ?? "", documentId: documentid },
    { enabled: Boolean(workspace.data?.id) }
  )
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col p-4">
      {workspace.data?.id && (
        <DocumentEditor
          documentId={documentid}
          workspaceId={workspace.data.id}
        />
      )}
    </div>
  )
}
