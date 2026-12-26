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
  BotIcon,
  CheckIcon,
  MessageSquareIcon,
  MoreVerticalIcon,
  TrashIcon,
  UserIcon,
  UserPlusIcon,
  UsersIcon,
  XIcon,
} from "lucide-react"
import { use, useEffect, useMemo, useState } from "react"
import { useMembership, useReadyNavigation, useWorkspace } from "@/lib/queries"
import { usePageTitle } from "@/lib/pageTitle"
import { PresenceDot } from "@/components/client/PresenceDot"
import { presenceOrder } from "@/lib/presence"
import { RoleIcon } from "@/components/client/RoleIcon"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { useRouter } from "next/navigation"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@workspace/ui/components/tabs"
import { CreateGroupDialog } from "@/createGroupDialog"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog"
import type { WorkspaceGroup } from "@workspace/backend/generated/prisma/client"

export default function ({
  params,
}: {
  params: Promise<{ workspaceslug: string }>
}) {
  const { workspaceslug } = use(params)
  const nav = useReadyNavigation()
  const workspace = useWorkspace(workspaceslug)
  usePageTitle("Directory", workspace.data?.name)
  const sections = useMemo(() => {
    const byName = (a: { name: string }, b: { name: string }) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
    const all = workspace.data?.memberships.filter(item => item.appId == undefined) ?? []
    const active = all.filter((m) => !m.deactivated)

    const online = active
      .filter((m) => m.presence !== "offline")
      .sort(
        (a, b) =>
          presenceOrder[a.presence] - presenceOrder[b.presence] || byName(a, b)
      )
    const inactive = active.filter((m) => m.presence === "offline").sort(byName)
    const deactivated = all.filter((m) => m.deactivated).sort(byName)

    return [
      { key: "online", title: "Online", members: online },
      { key: "inactive", title: "Inactive", members: inactive },
      { key: "deactivated", title: "Deactivated", members: deactivated },
    ].filter((s) => s.members.length > 0)
  }, [workspace.data?.memberships])
  const { refetch } = workspace
  useEffect(() => {
    const interval = setInterval(() => refetch(), 30000)
    return () => clearInterval(interval)
  }, [refetch])
  const [inviteUserDialogOpen, setInviteUserDialogOpen] = useState(false)
  const [createGroupDialogOpen, setCreateGroupDialogOpen] = useState(false)
  const [directoryTab, setDirectoryTab] = useState("members")
  const isMobile = useIsMobile()
  const membership = useMembership(workspace.data?.id)
  const createWorkspace = trpc.channel.createOrGetDirectMessage.useMutation()
  const deactivate = trpc.workspace.modifyUserActivation.useMutation({
    onSuccess: () => {
      workspace.refetch()
    },
  })
  const deleteGroup = trpc.workspace.deleteGroup.useMutation({
    onSuccess: async () => {
      await workspace.refetch()
      setDeleteGroupDialogOpen(false)
      setGroupToDelete(null)
    },
  })
  const [groupToDelete, setGroupToDelete] = useState<WorkspaceGroup | null>(null)
  const [deleteGroupDialogOpen, setDeleteGroupDialogOpen] = useState(false)
  const router = useRouter()
  return (
    <div className="flex h-full w-full flex-col">
      <Tabs value={directoryTab} onValueChange={setDirectoryTab}>
        <div className="flex h-12.5 w-full flex-row items-center border-b px-2">
          <Button variant={"ghost"}>
            <BookUserIcon />
            Directory
          </Button>
          {/* <p className="text-sm text-muted-foreground ml-2">Channel Description</p> */}
          <div className="mx-2 mr-3 h-5 w-px bg-border" />
          <TabsList variant="line" className="h-12.5! gap-2 p-0! pb-0!">
            <TabsTrigger
              value="members"
              className="top-0 h-12.5 items-center after:bottom-0!"
            >
              <UserIcon className="size-4" />
              Members
            </TabsTrigger>
            <TabsTrigger
              value="groups"
              className="top-0 h-12.5 items-center after:bottom-0!"
            >
              <UsersIcon className="size-4" />
              Groups
            </TabsTrigger>
          </TabsList>
          <div className="flex-1" />
          {/* <Button variant={"ghost"} size="icon">
                  <SearchIcon />
              </Button>
              <Button variant={"ghost"} size="icon">
                  <MoreVerticalIcon />
              </Button> */}
          {membership.data?.role != "MEMBER" &&
            (directoryTab === "groups" ? (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Create group"
                title="Create group"
                onClick={() => setCreateGroupDialogOpen(true)}
              >
                <UsersIcon />
              </Button>
            ) : (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Invite user"
                title="Invite user"
                onClick={() => setInviteUserDialogOpen(true)}
              >
                <UserPlusIcon />
              </Button>
            ))}
          <InviteUserDialog
            open={inviteUserDialogOpen}
            setOpen={setInviteUserDialogOpen}
            workspace={workspace}
          />
          <CreateGroupDialog
            open={createGroupDialogOpen}
            setOpen={setCreateGroupDialogOpen}
            workspace={workspace}
          />
          <Dialog
            open={deleteGroupDialogOpen}
            onOpenChange={(open) => {
              setDeleteGroupDialogOpen(open)
              if (!open) setGroupToDelete(null)
            }}
          >
            <DialogContent>
              <DialogHeader>
                <DialogTitle>
                  Delete “{groupToDelete?.displayName ?? groupToDelete?.name}”?
                </DialogTitle>
                <DialogDescription>
                  This will permanently delete the group and remove its members.
                  This action cannot be undone.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => {
                    setDeleteGroupDialogOpen(false)
                    setGroupToDelete(null)
                  }}
                >
                  <XIcon />
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  disabled={!groupToDelete || deleteGroup.isPending}
                  onClick={() => {
                    if (!groupToDelete || !workspace.data) return
                    deleteGroup.mutate({
                      id: groupToDelete.id,
                      workspaceId: workspace.data.id,
                    })
                  }}
                >
                  <TrashIcon />
                  Delete Group
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
        <TabsContent value={"members"}>
          <div className="flex-1 p-4">
            <div className={isMobile ? "mx-auto" : "mx-auto max-w-[70%]"}>
              {sections.map((section) => (
                <div key={section.key} className="mb-6">
                  <h2 className="mb-2 px-1 text-sm font-medium text-muted-foreground">
                    {section.title} - {section.members.length}
                  </h2>
                  <ItemGroup className="gap-0 overflow-hidden rounded-xl! border">
                    {section.members.map((item, index) => {
                      return (
                        <div key={index}>
                          {index !== 0 && <Separator />}
                          <Item
                            onClick={() => [
                              router.push(
                                "/client/" +
                                  workspaceslug +
                                  "/directory/user/" +
                                  item.id
                              ),
                            ]}
                            className={`flex rounded-none py-1 ${item.id === membership.data?.id ? "bg-border" : "hover:bg-foreground/5"} ${item.deactivated ? "opacity-50" : ""}`}
                          >
                            <ItemMedia variant={"icon"} className="pt-1.5">
                              {item.appId ? <BotIcon /> : <UserIcon />}
                            </ItemMedia>
                            <ItemContent className="flex flex-row gap-2">
                              <ItemTitle>{item.name}</ItemTitle>
                              <ItemDescription>
                                <span
                                  className={`inline-flex items-center gap-1.5 ${item.deactivated ? "invisible" : ""}`}
                                >
                                  <PresenceDot presence={item.presence} />
                                </span>
                              </ItemDescription>
                            </ItemContent>
                            <RoleIcon role={item.role} />
                            <ItemActions onClick={(ev) => ev.stopPropagation()}>
                              <DropdownMenu>
                                <DropdownMenuTrigger
                                  render={
                                    <Button size="icon" variant={"ghost"}>
                                      <MoreVerticalIcon />
                                    </Button>
                                  }
                                />
                                <DropdownMenuContent className="w-auto">
                                  <DropdownMenuItem
                                    variant={
                                      item.deactivated ? "default" : "destructive"
                                    }
                                    onClick={() => {
                                      deactivate.mutate({
                                        membershipId: item.id,
                                        action: item.deactivated
                                          ? "ACTIVATE"
                                          : "DEACTIVATE",
                                      })
                                    }}
                                  >
                                    {item.deactivated ? (
                                      <>
                                        <CheckIcon /> Activate User
                                      </>
                                    ) : (
                                      <>
                                        <XIcon /> Deactivate User
                                      </>
                                    )}
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => {
                                      if (
                                        !workspace.data ||
                                        (!item.userId && !item.appId)
                                      )
                                        return
                                      createWorkspace
                                        .mutateAsync({
                                          workspaceId: workspace.data.id,
                                          ...(item.appId
                                            ? { appId: item.appId }
                                            : { userId: item.userId! }),
                                        })
                                        .then((res) =>
                                          nav.toChannel(workspaceslug, res.id)
                                        )
                                    }}
                                  >
                                    <MessageSquareIcon /> Direct message
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </ItemActions>
                          </Item>
                        </div>
                      )
                    })}
                  </ItemGroup>
                </div>
              ))}
            </div>
          </div>
        </TabsContent>
        <TabsContent value="groups">
              <div className="flex-1 p-4">
                <div className={isMobile ? "mx-auto" : "mx-auto max-w-[70%]"}>
                  <ItemGroup className="gap-0 overflow-hidden rounded-xl! border">
                    {workspace.data?.groups.map((item, index) => {
                      return (
                        <div key={index}>
                          {index !== 0 && <Separator />}
                          <Item
                            onClick={() => [
                              router.push(
                                "/client/" +
                                  workspaceslug +
                                  "/directory/group/" +
                                  item.id
                              ),
                            ]}
                            className={`flex rounded-none py-1 hover:bg-foreground/5`}
                          >
                            <ItemMedia variant={"icon"} className="pt-1.5">
                              <UsersIcon />
                            </ItemMedia>
                            <ItemContent className="flex flex-row gap-2">
                              <ItemTitle>{item.name}</ItemTitle>
                              <ItemDescription>
                                {item.memberships.length} User{item.memberships.length !== 1 && "s"}
                              </ItemDescription>
                            </ItemContent>
                            {/* <RoleIcon role={item.role} /> */}
                            {membership.data?.role !== "MEMBER" && (
                              <ItemActions onClick={(ev) => ev.stopPropagation()}>
                                <DropdownMenu>
                                  <DropdownMenuTrigger
                                    render={
                                      <Button size="icon" variant="ghost">
                                        <MoreVerticalIcon />
                                      </Button>
                                    }
                                  />
                                  <DropdownMenuContent className="w-auto">
                                    <DropdownMenuItem
                                      variant="destructive"
                                      onClick={() => {
                                        setGroupToDelete(item)
                                        setDeleteGroupDialogOpen(true)
                                      }}
                                    >
                                      <TrashIcon /> Delete Group
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </ItemActions>
                            )}
                          </Item>
                        </div>
                      )
                    })}
                  </ItemGroup>
                </div>
              </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
