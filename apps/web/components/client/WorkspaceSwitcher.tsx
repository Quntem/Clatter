"use client"
import { trpc } from "@/lib/trpc"
import { Button } from "@workspace/ui/components/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"
import {
  CheckIcon,
  Layers3Icon,
  PlusCircleIcon,
  PlusIcon,
  XIcon,
} from "lucide-react"
import React, { useEffect, useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/dialog"
import { Input } from "@workspace/ui/components/input"
import {
  InputGroup,
  InputGroupInput,
  InputGroupText,
} from "@workspace/ui/components/input-group"
import { Field, FieldTitle } from "@workspace/ui/components/field"
import { usePathname, useRouter } from "next/navigation"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { useReadyNavigation } from "@/lib/queries"
import { LIMITS } from "@workspace/backend/limits"
import { WorkspaceIcon } from "./WorkspaceIcon"
import posthog from "posthog-js"
import { capture } from "./posthog"

export function WorkspaceSwitcherSidebar() {
  const workspaces = trpc.workspace.list.useQuery()
  const pathname = usePathname()
  const nav = useReadyNavigation()
  const utils = trpc.useUtils()
  const [pendingSlug, setPendingSlug] = useState<string | null>(null)
  useEffect(() => {
    setPendingSlug(null)
  }, [pathname])
  const [dragId, setDragId] = useState<string | null>(null)
  const reorder = trpc.workspace.reorder.useMutation({
    onSettled: () => workspaces.refetch(),
  })

  const moveWorkspace = (fromId: string, toId: string) => {
    utils.workspace.list.setData(undefined, (old) => {
      if (!old || fromId === toId) return old
      const from = old.findIndex((item) => item.workspaceId === fromId)
      const to = old.findIndex((item) => item.workspaceId === toId)
      if (from < 0 || to < 0) return old
      const next = [...old]
      next.splice(to, 0, next.splice(from, 1)[0]!)
      return next
    })
  }

  return (
    <div className="flex h-full w-17.5 flex-col items-center gap-4 border-r bg-sidebar pt-4">
      {workspaces.data?.map((item) => {
        const slug = item.workspace.slug
        const active = pendingSlug
          ? pendingSlug === slug
          : pathname === `/client/${slug}` ||
            pathname.startsWith(`/client/${slug}/`)
        return (
          <WorkspaceSwitcherSidebarItem
            key={slug}
            workspace={item}
            active={active}
            dragging={dragId === item.workspaceId}
            dragProps={{
              draggable: true,
              onDragStart: (ev) => {
                ev.dataTransfer.effectAllowed = "move"
                ev.dataTransfer.setData("text/plain", item.workspaceId)
                setDragId(item.workspaceId)
              },
              onDragOver: (ev) => {
                ev.preventDefault()
                if (dragId) moveWorkspace(dragId, item.workspaceId)
              },
              onDragEnd: () => {
                setDragId(null)
                reorder.mutate({
                  workspaceIds:
                    workspaces.data?.map((w) => w.workspaceId) ?? [],
                })
              },
            }}
            onClick={() => {
              setPendingSlug(slug)
              nav.toWorkspace(slug)
            }}
          />
        )
      })}
      <CreateWorkspaceDialog workspaces={workspaces} />
    </div>
  )
}

export function CreateWorkspaceDialog({
  workspaces,
}: {
  workspaces: ReturnType<typeof trpc.workspace.list.useQuery>
}) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [workspaceName, setWorkspaceName] = useState("")
  const [workspaceSlug, setWorkspaceSlg] = useState("")
  const createWorkspaceMutation = trpc.workspace.create.useMutation()
  const invites = trpc.workspace.getInvites.useQuery()
  const actionInvite = trpc.workspace.actionInvite.useMutation({
    onSuccess: () => {
      invites.refetch()
      workspaces.refetch()
    },
  })
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant={"outline"} className="h-10 w-10 cursor-pointer">
              <PlusIcon />
            </Button>
          }
        />
        <DropdownMenuContent className="w-auto">
          <DropdownMenuItem onClick={() => setDialogOpen(true)}>
            <PlusCircleIcon /> Create New Workspace
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuLabel>Invites</DropdownMenuLabel>
            {invites.data
              ?.filter((item) => item.status == "PENDING")
              .map((item) => {
                return (
                  <DropdownMenuSub key={item.id}>
                    <DropdownMenuSubTrigger>
                      <Layers3Icon />
                      {item.workspace.name}
                    </DropdownMenuSubTrigger>
                    <DropdownMenuSubContent>
                      <DropdownMenuItem
                        onClick={() => {
                          actionInvite
                            .mutateAsync({
                              action: "ACCEPT",
                              inviteId: item.id,
                            })
                            .then(() => {
                              capture("invite_accept", {
                                workspaceId: item.workspaceId,
                                method: "DIRECT",
                              })
                            })
                        }}
                      >
                        <CheckIcon /> Accept
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => {
                          actionInvite.mutate({
                            action: "REJECT",
                            inviteId: item.id,
                          })
                        }}
                      >
                        <XIcon /> Decline
                      </DropdownMenuItem>
                    </DropdownMenuSubContent>
                  </DropdownMenuSub>
                )
              })}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Workspace</DialogTitle>
            <DialogDescription>Create a new Workspace</DialogDescription>
          </DialogHeader>
          <Field>
            <FieldTitle>Workspace Name</FieldTitle>
            <Input
              placeholder="Workspace Name"
              value={workspaceName}
              onChange={(event) => setWorkspaceName(event.target.value)}
              maxLength={LIMITS.workspaceName}
            />
          </Field>
          <Field>
            <FieldTitle>Workspace Slug</FieldTitle>
            <InputGroup>
              <InputGroupText className="pl-2">
                workspace.clatter.work/
              </InputGroupText>
              <InputGroupInput
                className="pl-0"
                placeholder="slug"
                value={workspaceSlug}
                onChange={(event) => setWorkspaceSlg(event.target.value)}
                maxLength={LIMITS.workspaceSlug}
              />
            </InputGroup>
          </Field>
          <DialogFooter>
            <Button variant={"outline"} onClick={() => setDialogOpen(false)}>
              <XIcon />
              Cancel
            </Button>
            <Button
              disabled={
                !workspaceName.trim() ||
                !workspaceSlug.trim() ||
                createWorkspaceMutation.isPending
              }
              onClick={() => {
                createWorkspaceMutation
                  .mutateAsync({
                    name: workspaceName,
                    slug: workspaceSlug,
                  })
                  .then(() => {
                    workspaces.refetch()
                    setDialogOpen(false)
                    setWorkspaceName("")
                    setWorkspaceSlg("")
                  })
              }}
            >
              <CheckIcon />
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

export function WorkspaceSwitcherSidebarItem({
  active,
  onClick,
  workspace,
  dragging,
  dragProps,
}: {
  active?: boolean
  onClick?: () => void
  workspace: { workspace: { name: string; slug: string; image: string | null } }
  dragging?: boolean
  dragProps?: React.HTMLAttributes<HTMLDivElement>
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <div
            className={`group relative h-10 w-10 cursor-pointer ${dragging ? "opacity-40" : ""}`}
            onClick={onClick}
            {...dragProps}
          >
            <div
              className={`absolute top-1/2 -left-3.5 w-1 -translate-y-1/2 rounded-r-full bg-foreground transition-[height,opacity] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none ${active ? "h-5 opacity-100" : "h-0 opacity-0 group-hover:h-2 group-hover:opacity-100"}`}
            />
            <div
              className={`h-full w-full overflow-hidden transition-[border-radius,transform,box-shadow] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none ${active ? "rounded-lg" : "rounded-[20px] group-hover:rounded-lg"}`}
            >
              <WorkspaceIcon image={workspace.workspace.image} />
            </div>
          </div>
        }
      />
      <TooltipContent side="right">{workspace.workspace.name}</TooltipContent>
    </Tooltip>
  )
}
