"use client"
import { trpc } from "@/lib/trpc"
import { Button } from "@workspace/ui/components/button"
import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteEmpty,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
} from "@workspace/ui/components/reui/autocomplete"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog"
import { Field, FieldTitle } from "@workspace/ui/components/field"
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
  ArrowLeftIcon,
  CrownIcon,
  FileIcon,
  HandshakeIcon,
  HashIcon,
  LockIcon,
  MailIcon,
  MessageSquareIcon,
  MoreVerticalIcon,
  PlusIcon,
  TextCursorInputIcon,
  TrashIcon,
  UserIcon,
  UserPlusIcon,
  UsersIcon,
  XIcon,
} from "lucide-react"
import { Fragment, use, useState } from "react"
import { useMembership, useReadyNavigation, useWorkspace } from "@/lib/queries"
import { usePageTitle } from "@/lib/pageTitle"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { CreateDocumentDialog } from "@/createDocumentDialog"
import { useRouter } from "next/navigation"
import { skipToken } from "@tanstack/react-query"
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenuButton,
} from "@workspace/ui/components/sidebar"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@workspace/ui/components/select"

export default function ({
  params,
}: {
  params: Promise<{ workspaceslug: string; groupid: string }>
}) {
  const { workspaceslug, groupid } = use(params)
  const workspace = useWorkspace(workspaceslug)
  const membership = trpc.workspace.getMembership.useQuery(
    workspace.data?.id ? { workspaceId: workspace.data.id } : skipToken
  )
  usePageTitle("Profile", workspace.data?.name)
  const [createDocumentDialogOpen, setCreateDocumentDialogOpen] =
    useState(false)
  const [addUserDialogOpen, setAddUserDialogOpen] = useState(false)
  const [addChannelDialogOpen, setAddChannelDialogOpen] = useState(false)
  const [newUserId, setNewUserId] = useState("")
  const [newChannelId, setNewChannelId] = useState("")
  const [newChannelRole, setNewChannelRole] = useState<"MEMBER" | "ADMIN">("MEMBER")
  const [groupMembershipToRemove, setGroupMembershipToRemove] = useState<{
    id: string
    name: string
  } | null>(null)
  const [removeUserDialogOpen, setRemoveUserDialogOpen] = useState(false)
  const nav = useReadyNavigation()
  const isMobile = useIsMobile()
  const createWorkspace = trpc.channel.createOrGetDirectMessage.useMutation()
  const createOrGetDirectMessage =
    trpc.channel.createOrGetDirectMessage.useMutation()
  const deactivate = trpc.workspace.modifyUserActivation.useMutation({
    onSuccess: () => {
      workspace.refetch()
    },
  })
  const router = useRouter()
  const group = trpc.workspace.getGroup.useQuery(
    workspace.data?.id
      ? { workspaceId: workspace.data.id, id: groupid }
      : skipToken
  )
  const addGroupMember = trpc.workspace.addGroupMember.useMutation({
    onSuccess: async () => {
      await group.refetch()
      await workspace.refetch()
      setNewUserId("")
      setAddUserDialogOpen(false)
    },
  })
  const removeGroupMember = trpc.workspace.removeGroupMember.useMutation({
    onSuccess: async () => {
      await group.refetch()
      await workspace.refetch()
      setRemoveUserDialogOpen(false)
      setGroupMembershipToRemove(null)
    },
  })
  const addGroupChannel = trpc.workspace.addGroupChannel.useMutation({
    onSuccess: async () => {
      await group.refetch()
      setNewChannelId("")
      setNewChannelRole("MEMBER")
      setAddChannelDialogOpen(false)
    },
  })
  const removeGroupChannel = trpc.workspace.removeGroupChannel.useMutation({
    onSuccess: () => group.refetch(),
  })
  const groupMemberIds = new Set(
    group.data?.memberships.map((item) => item.workspaceMembershipId) ?? []
  )
  const availableMembers =
    workspace.data?.memberships.filter((item) => !groupMemberIds.has(item.id)) ?? []
  const groupChannelIds = new Set(
    group.data?.channelConnections.map((item) => item.channelId) ?? []
  )
  const availableChannels =
    group.data?.availableChannels.filter(
      (channel) =>
        channel.visibility !== "DIRECT" &&
        channel.visibility !== "APP" &&
        !channel.archived &&
        !groupChannelIds.has(channel.id)
    ) ?? []
  return (
    <div className="flex h-full w-full flex-col">
      <div className="flex h-12.5 w-full flex-row items-center border-b px-2">
        <Button
          variant={"ghost"}
          onClick={() => {
            router.back()
          }}
        >
          <ArrowLeftIcon />
          Back
        </Button>
        {/* <p className="text-sm text-muted-foreground ml-2">Channel Description</p> */}
        <div className="flex-1" />
        {/* <Button variant={"ghost"} size="icon">
                <SearchIcon />
            </Button>
            <Button variant={"ghost"} size="icon">
                <MoreVerticalIcon />
            </Button> */}
      </div>
      <div className="flex flex-1 flex-col">
        <div className="flex w-full flex-col border-b-1 p-6">
          <div className="flex flex-row items-center gap-4">
            <div className="flex h-[60px] w-[60px] flex-row items-center justify-center rounded-lg border-1 bg-muted">
              <UsersIcon />
            </div>
            <div>
              <div className="text-2xl font-medium">
                {group.data?.name}
              </div>
              <div className="text-md">{group.data?.memberships.length} Member{group.data?.memberships.length !== 1 && "s"}</div>
            </div>
          </div>
          <div className="mt-6 flex flex-row gap-2">
            <Button
              variant={"outline"}
              onClick={() => setAddUserDialogOpen(true)}
            >
              <UserPlusIcon />
              Add User
            </Button>
            <Button
              variant={"outline"}
              onClick={() => setAddChannelDialogOpen(true)}
            >
              <HashIcon />
              Add Channel
            </Button>
          </div>
        </div>
        <Dialog
          open={addUserDialogOpen}
          onOpenChange={(open) => {
            setAddUserDialogOpen(open)
            if (!open) setNewUserId("")
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add User to {group.data?.displayName ?? group.data?.name}</DialogTitle>
            </DialogHeader>
            <Field>
              <FieldTitle>User</FieldTitle>
              <Autocomplete
                value={newUserId}
                onValueChange={setNewUserId}
                items={availableMembers.map((item) => ({
                  label: item.name,
                  value: item.id,
                }))}
                filter={(item, query) =>
                  item.label.toLowerCase().includes(query.toLowerCase())
                }
              >
                <AutocompleteInput placeholder="Search workspace members..." />
                <AutocompleteContent>
                  <AutocompleteEmpty>No members available.</AutocompleteEmpty>
                  <AutocompleteList>
                    {(item) => (
                      <AutocompleteItem key={item.value} value={item.value}>
                        <UserIcon />
                        {item.label}
                      </AutocompleteItem>
                    )}
                  </AutocompleteList>
                </AutocompleteContent>
              </Autocomplete>
            </Field>
            <DialogFooter>
              <Button
                disabled={
                  !newUserId ||
                  !workspace.data ||
                  !group.data ||
                  addGroupMember.isPending
                }
                onClick={() => {
                  if (!workspace.data || !group.data || !newUserId) return
                  addGroupMember.mutate({
                    workspaceId: workspace.data.id,
                    groupId: group.data.id,
                    membershipId: newUserId,
                  })
                }}
              >
                <UserPlusIcon />
                Add User
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <Dialog
          open={addChannelDialogOpen}
          onOpenChange={(open) => {
            setAddChannelDialogOpen(open)
            if (!open) {
              setNewChannelId("")
              setNewChannelRole("MEMBER")
            }
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                Add Channel to {group.data?.displayName ?? group.data?.name}
              </DialogTitle>
              <DialogDescription>
                Link a workspace channel to this group.
              </DialogDescription>
            </DialogHeader>
            <Field>
              <FieldTitle>Channel</FieldTitle>
              <Autocomplete
                value={newChannelId}
                onValueChange={setNewChannelId}
                items={availableChannels.map((channel) => ({
                  label: channel.name,
                  value: channel.id,
                }))}
                filter={(item, query) =>
                  item.label.toLowerCase().includes(query.toLowerCase())
                }
              >
                <AutocompleteInput placeholder="Search workspace channels..." />
                <AutocompleteContent>
                  <AutocompleteEmpty>No channels available.</AutocompleteEmpty>
                  <AutocompleteList>
                    {(item) => (
                      <AutocompleteItem key={item.value} value={item.value}>
                        <HashIcon />
                        {item.label}
                      </AutocompleteItem>
                    )}
                  </AutocompleteList>
                </AutocompleteContent>
              </Autocomplete>
            </Field>
            <Field>
              <FieldTitle>
                Role
              </FieldTitle>
              <Select value={newChannelRole} onValueChange={(value) => value && setNewChannelRole(value)}>
                <SelectTrigger><SelectValue placeholder="Role" /></SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="MEMBER"><UserIcon />Member</SelectItem>
                    <SelectItem value="ADMIN"><CrownIcon />Admin</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <DialogFooter>
              <Button
                disabled={
                  !newChannelId ||
                  !workspace.data ||
                  !group.data ||
                  addGroupChannel.isPending
                }
                onClick={() => {
                  if (!workspace.data || !group.data || !newChannelId) return
                  addGroupChannel.mutate({
                    workspaceId: workspace.data.id,
                    groupId: group.data.id,
                    channelId: newChannelId,
                    role: newChannelRole,
                  })
                }}
              >
                <HashIcon />
                Add Channel
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <Dialog
          open={removeUserDialogOpen}
          onOpenChange={(open) => {
            setRemoveUserDialogOpen(open)
            if (!open) setGroupMembershipToRemove(null)
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                Remove “{groupMembershipToRemove?.name ?? ""}” from this group?
              </DialogTitle>
              <DialogDescription>
                This person will no longer be a member of this group.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  setRemoveUserDialogOpen(false)
                  setGroupMembershipToRemove(null)
                }}
              >
                <XIcon />
                Cancel
              </Button>
              <Button
                variant="destructive"
                disabled={!groupMembershipToRemove || removeGroupMember.isPending}
                onClick={() => {
                  if (!workspace.data || !groupMembershipToRemove) return
                  removeGroupMember.mutate({
                    workspaceId: workspace.data.id,
                    groupMembershipId: groupMembershipToRemove.id,
                  })
                }}
              >
                <TrashIcon />
                Remove User
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <div className="flex h-full w-full flex-row gap-6 p-6">
          <div className="h-full w-full flex-1">
            <h2 className="mb-3 text-lg font-medium">User information</h2>
            <ItemGroup className="gap-0 overflow-hidden rounded-xl border">
              <Item>
                <ItemMedia variant={"icon"}>
                  <TextCursorInputIcon />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>Name</ItemTitle>
                  <ItemDescription>
                    {group.data?.name || "Not provided"}
                  </ItemDescription>
                </ItemContent>
              </Item>
              <Separator />
              <Item>
                <ItemMedia variant={"icon"}>
                  <UsersIcon />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>Member Count</ItemTitle>
                  <ItemDescription>
                    {group.data?.memberships.length} Member{group.data?.memberships.length !== 1 && "s"}
                  </ItemDescription>
                </ItemContent>
              </Item>
            </ItemGroup>
            <h2 className="mb-3 text-lg font-medium mt-6">Group Members</h2>
            <ItemGroup className="gap-0 overflow-hidden rounded-xl border">
              {group.data?.memberships.map((item, index) => {
                return (
                  <div key={index}>
                    {index !== 0 && <Separator />}
                    <Item
                      onClick={() => [
                        router.push(
                          "/client/" +
                            workspaceslug +
                            "/directory/user/" +
                            item.workspaceMembershipId
                        ),
                      ]}
                      className={`flex rounded-none py-1 hover:bg-foreground/5`}
                    >
                      <ItemMedia variant={"icon"} className="pt-1.5">
                        <UsersIcon />
                      </ItemMedia>
                      <ItemContent className="flex flex-row gap-2">
                        <ItemTitle>{item.workspaceMembership.name}</ItemTitle>
                        <ItemDescription>
                          {/* {item.memberships.length} User{item.memberships.length !== 1 && "s"} */}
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
                                  setGroupMembershipToRemove({
                                    id: item.id,
                                    name: item.workspaceMembership.name,
                                  })
                                  setRemoveUserDialogOpen(true)
                                }}
                              >
                                <TrashIcon /> Remove User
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
          <SidebarGroup className="w-[300px] p-0">
            <SidebarGroupLabel>Channels in group</SidebarGroupLabel>
            <SidebarGroupContent>
              {group.data?.channelConnections.length === 0 && (
                <div className="px-2 py-1 text-sm text-muted-foreground">
                  No channels linked yet.
                </div>
              )}
              {group.data?.channelConnections.map((connection) => {
                const channel = connection.channel
                if (
                  channel.visibility === "DIRECT" ||
                  channel.visibility === "APP"
                )
                  return null
                return (
                  <Fragment key={connection.id}>
                    <div className="group/channel-item relative">
                      <SidebarMenuButton
                        className="pr-8"
                        onClick={() => nav.toChannel(workspaceslug, channel.id)}
                      >
                        {channel.workspaceId !== workspace.data?.id ||
                        channel.externalConnections.length > 0 ? (
                          <HandshakeIcon />
                        ) : channel.visibility === "PRIVATE" ? (
                          <LockIcon />
                        ) : (
                          <HashIcon />
                        )}
                        {channel.name}
                      </SidebarMenuButton>
                      {membership.data?.role !== "MEMBER" && (
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Unlink ${channel.name} from group`}
                          className="absolute top-1 right-1 size-6 opacity-0 group-focus-within/channel-item:opacity-100 group-hover/channel-item:opacity-100"
                          disabled={removeGroupChannel.isPending}
                          onClick={(event) => {
                            event.stopPropagation()
                            if (!workspace.data) return
                            removeGroupChannel.mutate({
                              workspaceId: workspace.data.id,
                              groupChannelConnectionId: connection.id,
                            })
                          }}
                        >
                          <XIcon />
                        </Button>
                      )}
                    </div>
                  </Fragment>
                )
              })}
            </SidebarGroupContent>
          </SidebarGroup>
        </div>
      </div>
    </div>
  )
}
