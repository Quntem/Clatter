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
import { DocumentEditor } from "./documenteditor-lazy"
import { skipToken } from "@tanstack/react-query"
import { useRouter } from "next/navigation"

export default function ({
  params,
}: {
  params: Promise<{ workspaceslug: string; documentid: string }>
}) {
  const { workspaceslug, documentid } = use(params)
  const router = useRouter()
  const nav = useReadyNavigation()
  const workspace = useWorkspace(workspaceslug)
  const membership = trpc.workspace.getMembership.useQuery(
    workspace.data?.id ? { workspaceId: workspace.data.id } : skipToken
  )
  usePageTitle("Editor", workspace.data?.name)
  const document = trpc.document.get.useQuery(
    { workspaceId: workspace.data?.id ?? "", documentId: documentid },
    { enabled: Boolean(workspace.data?.id) }
  )
  const [renaming, setRenaming] = useState(false)
  const [name, setName] = useState("")
  const renameDocument = trpc.document.update.useMutation({
    onSuccess: () => {
      setRenaming(false)
      void document.refetch()
    },
  })
  const deleteDocument = trpc.document.delete.useMutation({
    onSuccess: () => {
      router.push(`/client/${workspaceslug}/documents`)
    },
  })

  useEffect(() => {
    if (document.data?.name) setName(document.data.name)
  }, [document.data?.name])

  const saveName = () => {
    if (renameDocument.isPending) return
    const nextName = name.trim()
    if (!nextName || !workspace.data?.id || !document.data) return
    if (nextName === document.data.name) {
      setRenaming(false)
      return
    }
    renameDocument.mutate({
      workspaceId: workspace.data.id,
      documentId: documentid,
      name: nextName,
    })
  }
  return (
    <div className="flex h-full min-h-0 w-full min-w-0 flex-col">
      <div className="flex h-12.5 w-full flex-row items-center border-b px-2">
        {renaming ? (
          <Input
            aria-label="Document name"
            autoFocus
            className="max-w-xs"
            disabled={renameDocument.isPending}
            value={name}
            onChange={(event) => setName(event.target.value)}
            onBlur={saveName}
            onKeyDown={(event) => {
              if (event.key === "Enter") saveName()
              if (event.key === "Escape") {
                setName(document.data?.name ?? "")
                setRenaming(false)
              }
            }}
          />
        ) : (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button variant={"ghost"}>
                  <FileIcon />
                  {document.data?.name}
                  <ChevronDownIcon />
                </Button>
              }
            />
            <DropdownMenuContent>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <InfoIcon />
                  Document Info
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuGroup>
                    <DropdownMenuItem disabled>
                      Created:{" "}
                      {document.data?.createdAt
                        ? new Date(document.data.createdAt).toLocaleDateString()
                        : "?"}
                    </DropdownMenuItem>
                    <DropdownMenuItem disabled>
                      Last Edited:{" "}
                      {document.data?.updatedAt
                        ? new Date(document.data.updatedAt).toLocaleDateString()
                        : "?"}
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <HashIcon />
                  Channel
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuItem disabled>
                    Location:{" "}
                    {document.data?.channelId
                      ? document.data?.channel?.name
                      : "None"}
                  </DropdownMenuItem>
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger>
                      <FolderIcon />
                      Move
                    </DropdownMenuSubTrigger>
                    <DropdownMenuSubContent>
                      <DropdownMenuItem
                        onClick={() => {
                          if (!workspace.data?.id) return
                          renameDocument.mutate({
                            workspaceId: workspace.data.id,
                            documentId: documentid,
                            channelId: null,
                          })
                        }}
                      >
                        <XIcon /> No Channel
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      {membership.data?.channels
                        .filter((item) => item.channel.visibility !== "DIRECT")
                        .map((item) => {
                          return (
                            <DropdownMenuItem
                              onClick={() => {
                                if (!workspace.data?.id) return
                                renameDocument.mutate({
                                  workspaceId: workspace.data.id,
                                  documentId: documentid,
                                  channelId: item.channelId,
                                })
                              }}
                            >
                              {item.channel.workspaceId !==
                                workspace.data?.id ||
                              item.channel.externalConnections.length > 0 ? (
                                <HandshakeIcon />
                              ) : item.channel.visibility == "PRIVATE" ? (
                                <LockIcon />
                              ) : (
                                <HashIcon />
                              )}
                              {item.channel.name}
                            </DropdownMenuItem>
                          )
                        })}
                    </DropdownMenuSubContent>
                  </DropdownMenuSub>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuItem onClick={() => setRenaming(true)}>
                <PencilLineIcon />
                Rename
              </DropdownMenuItem>
              {document.data?.createdById === membership.data?.id && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    disabled={deleteDocument.isPending}
                    onClick={() => {
                      if (!workspace.data?.id || deleteDocument.isPending)
                        return
                      if (
                        !window.confirm(
                          "Delete this document? This cannot be undone."
                        )
                      )
                        return
                      deleteDocument.mutate({
                        workspaceId: workspace.data.id,
                        documentId: documentid,
                      })
                    }}
                  >
                    <XIcon />
                    {deleteDocument.isPending ? "Deleting…" : "Delete document"}
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        <div className="flex-1" />
      </div>
      <div className="min-h-0 min-w-0 flex-1 p-4">
        {workspace.data?.id && (
          <DocumentEditor
            documentId={documentid}
            workspaceId={workspace.data.id}
          />
        )}
      </div>
    </div>
  )
}
