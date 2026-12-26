"use client"
import { CreateChannelDialog } from "@/createChannelDialog"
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

export default function ({
  params,
}: {
  params: Promise<{ workspaceslug: string; groupid: string }>
}) {
  const { workspaceslug, groupid } = use(params)
  const workspace = useWorkspace(workspaceslug)
  const membership = trpc.workspace.getMembership.useQuery({workspaceId: workspace.data?.id})
  usePageTitle("Profile", workspace.data?.name)
  const [createDocumentDialogOpen, setCreateDocumentDialogOpen] =
    useState(false)
  const [addUserDialogOpen, setAddUserDialogOpen] = useState(false)
  const [newUserId, setNewUserId] = useState("")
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
  const addUser = trpc.workspace.addUser.useMutation({
    onSuccess: async () => {
      await group.refetch()
      await workspace.refetch()
      setNewUserId("")
      setAddUserDialogOpen(false)
    },
  })
  const removeUser = trpc.workspace.removeUser.useMutation({
    onSuccess: async () => {
      await group.refetch()
      await workspace.refetch()
      setRemoveUserDialogOpen(false)
      setGroupMembershipToRemove(null)
    },
  })
  const groupMemberIds = new Set(
    group.data?.memberships.map((item) => item.workspaceMembershipId) ?? []
  )
  const availableMembers =
    workspace.data?.memberships.filter((item) => !groupMemberIds.has(item.id)) ?? []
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
                  addUser.isPending
                }
                onClick={() => {
                  if (!workspace.data || !group.data || !newUserId) return
                  addUser.mutate({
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
                disabled={!groupMembershipToRemove || removeUser.isPending}
                onClick={() => {
                  if (!workspace.data || !groupMembershipToRemove) return
                  removeUser.mutate({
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
              {/* {membership.data?.channels
                .filter((channel) => channel.isInCommon)
                .map((channel) => channel.channel)
                .filter(
                  (channel) =>
                    channel.visibility !== "DIRECT" &&
                    channel.visibility !== "APP"
                )
                .map((channel) => {
                  return (
                    <Fragment key={channel.id}>
                      <div className="group/channel-item relative">
                        <SidebarMenuButton
                          className="pr-8"
                          onClick={() =>
                            nav.toChannel(workspaceslug, channel.id)
                          }
                        >
                          {channel.workspaceId !== workspace.data?.id ||
                          channel.externalConnections.length > 0 ? (
                            <HandshakeIcon />
                          ) : channel.visibility == "PRIVATE" ? (
                            <LockIcon />
                          ) : (
                            <HashIcon />
                          )}
                          {channel.name}
                        </SidebarMenuButton>
                      </div>
                    </Fragment>
                  )
                })} */}
            </SidebarGroupContent>
          </SidebarGroup>
        </div>
      </div>
    </div>
  )
}
