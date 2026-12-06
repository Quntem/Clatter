"use client"
import { trpc } from "@/lib/trpc"
import { Button } from "@workspace/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { Input } from "@workspace/ui/components/input"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@workspace/ui/components/item"
import { Label } from "@workspace/ui/components/label"
import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteEmpty,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
} from "@workspace/ui/components/reui/autocomplete"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import { Separator } from "@workspace/ui/components/separator"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@workspace/ui/components/tabs"
import {
  CameraIcon,
  CameraOffIcon,
  CrownIcon,
  EyeIcon,
  FileIcon,
  FingerprintIcon,
  HandshakeIcon,
  Hash,
  HashIcon,
  InfoIcon,
  Layers3Icon,
  ListEndIcon,
  LockIcon,
  LogOutIcon,
  MessageSquareIcon,
  MicIcon,
  MicOffIcon,
  MoreVerticalIcon,
  PhoneIcon,
  PhoneOffIcon,
  PlusIcon,
  ScreenShareIcon,
  ScreenShareOffIcon,
  SearchIcon,
  TrashIcon,
  UserIcon,
  UserPlusIcon,
  UsersIcon,
} from "lucide-react"
import { use, useEffect, useState } from "react"
import { useChannel, useMembership, useWorkspace } from "@/lib/queries"
import { LIMITS } from "@workspace/backend/limits"
import {
  CarouselLayout,
  GridLayout,
  ParticipantTile,
  TrackLoop,
  useRoomContext,
  useTrackRefContext,
  useTracks,
  useTrackToggle,
  VideoTrack,
} from "@livekit/components-react"
import { ConnectionState, Track } from "livekit-client"
import { useConnectionState } from "@livekit/components-react"
import { useParams, useRouter } from "next/navigation"
import { CreateChannelDialog } from "@/createChannelDialog"

export default function ({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ workspaceslug: string; channelid: string }>
}) {
  const { workspaceslug, channelid } = use(params)
  const [createSubchannelOpen, setCreateSubchannelOpen] = useState(false)
  const lkroom = useRoomContext()
  const connectionState = useConnectionState(lkroom)
  const workspace = useWorkspace(workspaceslug)
  const membership = useMembership(workspace.data?.id)
  const channel = useChannel(channelid)
  const [currentTab, setCurrentTab] = useState("chat")
  const router = useRouter()
  useEffect(() => {
    if (currentTab == "chat") {
      router.push("/client/" + workspaceslug + "/channel/" + channelid)
    } else if (currentTab.startsWith("document_")) {
      router.push("/client/" + workspaceslug + "/channel/" + channelid + "/document/" + currentTab.replaceAll("document_", ""))
    }
  }, [currentTab])
  const settled =
    !!channel.data &&
    !channel.isPlaceholderData &&
    !workspace.isPlaceholderData &&
    !membership.isPlaceholderData
  const removeMemberMutaion = trpc.channel.removeUser.useMutation({
    onSuccess: () => {
      channel.refetch()
      workspace.refetch()
    },
  })
  const removeExternalConnection =
    trpc.workspace.removeExternalConnection.useMutation({
      onSuccess: () => {
        channel.refetch()
        workspace.refetch()
      },
    })
  const joinMeeting = trpc.channel.getMeetingToken.useMutation({
    onSuccess: (data) => {
      lkroom.connect(process.env.NEXT_PUBLIC_LIVEKIT_URL!, data)
    },
  })
  return (
    <div className="flex h-full w-full flex-row">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex h-12.5 w-full flex-row items-center border-b px-2">
          <Dialog>
            <DialogTrigger
              render={
                <Button variant={"ghost"}>
                  {settled &&
                  channel.data &&
                  (channel.data.workspaceId !== workspace.data?.id ||
                    channel.data.externalConnections.length > 0) ? (
                    <HandshakeIcon />
                  ) : channel.data?.visibility == "PRIVATE" ? (
                    <LockIcon />
                  ) : channel.data?.visibility == "DIRECT" ? (
                    <UserIcon />
                  ) : (
                    <HashIcon />
                  )}
                  {!settled
                    ? ""
                    : channel.data?.visibility !== "DIRECT"
                      ? channel.data?.name
                      : channel.data?.members.filter(
                          (item) => item.userId !== membership.data?.id
                        )[0]?.membership.name}
                </Button>
              }
            />
            <DialogContent className="w-[500px]! max-w-[500px]! gap-0 p-0">
              <DialogHeader className="p-4 pb-2">
                <DialogTitle>
                  {channel.data?.visibility === "DIRECT"
                    ? (channel.data.members.find(
                        (item) => item.userId !== membership.data?.id
                      )?.membership.name ?? "")
                    : "#" + (channel.data?.name || "")}
                  {/* #{channel?.data?.name || ""} */}
                </DialogTitle>
              </DialogHeader>
              <Tabs className="gap-0">
                <div className="fles-row flex h-auto w-full border-b px-2">
                  <TabsList variant={"line"}>
                    <TabsTrigger value={"about"}>
                      <InfoIcon />
                      About
                    </TabsTrigger>
                    {channel.data?.visibility !== "DIRECT" && (
                      <TabsTrigger value={"members"}>
                        <UsersIcon />
                        Members
                      </TabsTrigger>
                    )}
                    {channel.data?.visibility !== "DIRECT" && (
                      <TabsTrigger value={"external"}>
                        <HandshakeIcon />
                        External
                      </TabsTrigger>
                    )}
                    {channel.data?.visibility !== "DIRECT" &&
                      channel.data?.parentChannelId == null && (
                        <TabsTrigger value={"subchannels"}>
                          <ListEndIcon />
                          Subchannels
                        </TabsTrigger>
                      )}
                  </TabsList>
                </div>
                <TabsContent
                  value={"about"}
                  className="flex flex-col gap-2 p-4"
                >
                  {/* <div className="flex flex-row items-center">
                                <div className="text-lg font-medium">
                                    Channel Info
                                </div>
                            </div> */}
                  <Item className="p-0">
                    <ItemMedia variant={"icon"}>
                      <FingerprintIcon />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>Channel ID</ItemTitle>
                      <ItemDescription>{channel.data?.id}</ItemDescription>
                    </ItemContent>
                  </Item>
                  {channel.data?.visibility !== "DIRECT" && (
                    <Item className="p-0">
                      <ItemMedia variant={"icon"}>
                        <Hash />
                      </ItemMedia>
                      <ItemContent>
                        <ItemTitle>Channel Name</ItemTitle>
                        <ItemDescription>{channel.data?.name}</ItemDescription>
                      </ItemContent>
                    </Item>
                  )}
                  <Item className="p-0">
                    <ItemMedia variant={"icon"}>
                      <EyeIcon />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>Channel Visibility</ItemTitle>
                      <ItemDescription>
                        {channel.data?.visibility}
                      </ItemDescription>
                    </ItemContent>
                  </Item>
                  <Item className="p-0">
                    <ItemMedia variant={"icon"}>
                      <MessageSquareIcon />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>Message Count</ItemTitle>
                      <ItemDescription>
                        {channel.data?.messages.length}
                      </ItemDescription>
                    </ItemContent>
                  </Item>
                </TabsContent>
                <TabsContent
                  value={"members"}
                  className="flex flex-col gap-4 p-4"
                >
                  {/* <div className="flex flex-row items-center">
                                <div className="text-lg font-medium">
                                    Members ({channel.data?.members.length})
                                </div>
                            </div> */}
                  <ItemGroup className="gap-0 overflow-hidden rounded-lg border">
                    {channel.data?.members.map((item, index) => {
                      return (
                        <div key={item.id}>
                          {index !== 0 && <Separator />}
                          <Item className="flex rounded-none py-1 hover:bg-foreground/5">
                            <ItemMedia variant={"icon"}>
                              <UserIcon />
                            </ItemMedia>
                            <ItemContent>
                              <ItemTitle>
                                {item.membership.name}: {item.role}
                              </ItemTitle>
                            </ItemContent>
                            <ItemActions>
                              <DropdownMenu>
                                <DropdownMenuTrigger
                                  render={
                                    <Button size="icon" variant={"ghost"}>
                                      <MoreVerticalIcon />
                                    </Button>
                                  }
                                />
                                <DropdownMenuContent>
                                  <DropdownMenuItem
                                    variant="destructive"
                                    onClick={() => {
                                      removeMemberMutaion.mutate({
                                        membershipId: item.id,
                                      })
                                    }}
                                  >
                                    <TrashIcon /> Remove
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </ItemActions>
                          </Item>
                        </div>
                      )
                    })}
                  </ItemGroup>
                  <AddUserToChannel
                    channel={channel}
                    workspaceslug={workspaceslug}
                  />
                </TabsContent>
                <TabsContent
                  value={"external"}
                  className="flex flex-col gap-4 p-4"
                >
                  {/* <div className="flex flex-row items-center">
                                <div className="text-lg font-medium">
                                    Members ({channel.data?.members.length})
                                </div>
                            </div> */}
                  {removeExternalConnection.error && (
                    <p className="text-sm text-destructive">
                      {removeExternalConnection.error.message}
                    </p>
                  )}
                  <ItemGroup className="gap-0 overflow-hidden rounded-lg border">
                    {channel.data?.externalConnections.map((item, index) => {
                      return (
                        <div key={item.id}>
                          {index !== 0 && <Separator />}
                          <Item className="flex rounded-none py-1 hover:bg-foreground/5">
                            <ItemMedia variant={"icon"}>
                              <Layers3Icon />
                            </ItemMedia>
                            <ItemContent>
                              <ItemTitle>{item.workspace.name}</ItemTitle>
                              <ItemDescription>
                                {item.accepted ? "Connected" : "Invite pending"}
                              </ItemDescription>
                            </ItemContent>
                            <ItemActions>
                              <DropdownMenu>
                                <DropdownMenuTrigger
                                  render={
                                    <Button size="icon" variant={"ghost"}>
                                      <MoreVerticalIcon />
                                    </Button>
                                  }
                                />
                                <DropdownMenuContent>
                                  <DropdownMenuItem
                                    variant="destructive"
                                    onClick={() => {
                                      removeExternalConnection.mutate({
                                        connectionId: item.id,
                                      })
                                    }}
                                  >
                                    <TrashIcon /> Remove
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </ItemActions>
                          </Item>
                        </div>
                      )
                    })}
                  </ItemGroup>
                  <CreateExternalConnection channel={channel} />
                </TabsContent>
                <TabsContent
                  value={"subchannels"}
                  className="flex flex-col gap-4 p-4"
                >
                  <ItemGroup className="gap-0 overflow-hidden rounded-lg border">
                    {channel.data?.subChannels.map((item, index) => {
                      return (
                        <div key={item.id}>
                          {index !== 0 && <Separator />}
                          <Item className="flex rounded-none py-1 hover:bg-foreground/5">
                            <ItemMedia variant={"icon"}>
                              <ListEndIcon />
                            </ItemMedia>
                            <ItemContent>
                              <ItemTitle>{item.name}</ItemTitle>
                            </ItemContent>
                            <ItemActions>
                              <DropdownMenu>
                                <DropdownMenuTrigger
                                  render={
                                    <Button size="icon" variant={"ghost"}>
                                      <MoreVerticalIcon />
                                    </Button>
                                  }
                                />
                                <DropdownMenuContent>
                                  <DropdownMenuItem
                                    variant="destructive"
                                    onClick={() => {
                                      removeMemberMutaion.mutate({
                                        membershipId: item.id,
                                      })
                                    }}
                                  >
                                    <TrashIcon /> Remove
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </ItemActions>
                          </Item>
                        </div>
                      )
                    })}
                  </ItemGroup>
                  <Button onClick={() => setCreateSubchannelOpen(true)}>
                    <PlusIcon />
                    Create Subchannel
                  </Button>
                  <CreateChannelDialog
                    workspace={workspace}
                    open={createSubchannelOpen}
                    setOpen={setCreateSubchannelOpen}
                    parentChannelId={channel.data?.id}
                  />
                </TabsContent>
              </Tabs>
            </DialogContent>
          </Dialog>
          <div className="h-5 w-px bg-border mx-2 mr-3" />
          {(channel.data?.documents.length > 0) && <Tabs className="h-[50px]! self-stretch p-0" value={currentTab} onValueChange={setCurrentTab}>
            <TabsList variant="line" className="h-[50px]! p-0! pb-0! gap-2">
              <TabsTrigger
                value="chat"
                className="items-center after:bottom-0! h-[50px] top-0"
              >
                <MessageSquareIcon className="size-4" />
                Chat
              </TabsTrigger>
              {channel.data?.documents.map(doc => {
                return <TabsTrigger
                  value={"document_" + doc.id}
                  className="items-center after:bottom-0! h-[50px] top-0"
                >
                  <FileIcon className="size-4" />
                  {doc.name}
                </TabsTrigger>
              })}
            </TabsList>
          </Tabs>}
          {/* <p className="text-sm text-muted-foreground ml-2">Channel Description</p> */}
          <div className="flex-1" />
          <Button
            variant={
              connectionState == ConnectionState.Connected &&
              lkroom.name == "clatter_meeting_channel_" + channel.data?.id
                ? "destructive"
                : "ghost"
            }
            size={
              connectionState == ConnectionState.Connected &&
              lkroom.name == "clatter_meeting_channel_" + channel.data?.id
                ? "default"
                : "icon"
            }
            onClick={() => {
              if (
                connectionState == ConnectionState.Connected &&
                lkroom.name == "clatter_meeting_channel_" + channel.data?.id
              ) {
                lkroom.disconnect()
              } else if (workspace.data) {
                if (connectionState == ConnectionState.Connected) {
                  lkroom.disconnect()
                }
                joinMeeting.mutate({
                  channelId: channelid,
                  workspaceId: workspace.data.id,
                })
              }
            }}
          >
            {connectionState == ConnectionState.Connected &&
            lkroom.name == "clatter_meeting_channel_" + channel.data?.id ? (
              <>
                <PhoneOffIcon />
                Leave
              </>
            ) : (
              <PhoneIcon />
            )}
          </Button>
          <Button
            variant={"ghost"}
            size="icon"
            disabled={!channel.data}
            onClick={() => {
              window.dispatchEvent(
                new CustomEvent("clatter:open-search", {
                  detail: { query: `channel:${channel.data?.name ?? ""} ` },
                })
              )
            }}
          >
            <SearchIcon />
          </Button>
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
                variant="destructive"
                onClick={() => {
                  const memberId = channel.data?.members.find(
                    (member) =>
                      member.membership.userId == membership.data?.userId
                  )?.id
                  if (memberId)
                    removeMemberMutaion.mutate({ membershipId: memberId })
                }}
              >
                <LogOutIcon /> Leave Channel
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {connectionState == ConnectionState.Connected &&
          lkroom.name == "clatter_meeting_channel_" + channel.data?.id && (
            <MeetingPanel workspaceslug={workspaceslug} />
          )}
        <div className="min-h-0 flex-1">{children}</div>
      </div>
      <div id="channel-replies-panel-slot" className="contents" />
    </div>
  )
}

function MeetingPanel({ workspaceslug }: { workspaceslug: string }) {
  const lkroom = useRoomContext()
  const connectionState = useConnectionState(lkroom)
  const tracks = useTracks([
    { source: Track.Source.Camera, withPlaceholder: true },
    { source: Track.Source.ScreenShare, withPlaceholder: false },
  ])
  const micToggle = useTrackToggle({
    source: Track.Source.Microphone,
  })
  const cameraToggle = useTrackToggle({
    source: Track.Source.Camera,
  })
  const screenshareToggle = useTrackToggle({
    source: Track.Source.ScreenShare,
  })
  return (
    <div className="box-border w-full border-b p-4">
      {/* <CarouselLayout tracks={tracks} className="h-full min-h-0">
      <div className="h-[300px] max-h-[300px] min-h-0 overflow-hidden">
        <ParticipantTile className="!h-full !max-h-full !min-h-0" />
      </div>
    </CarouselLayout> */}
      <div className="flex flex-row items-center justify-center gap-4">
        <TrackLoop tracks={tracks}>
          <ParticipentCard workspaceslug={workspaceslug} />
        </TrackLoop>
      </div>
      <div className="mt-4 flex flex-row items-center justify-center gap-2">
        <Button
          variant={micToggle.enabled ? "default" : "ghost"}
          size="icon"
          onClick={() => micToggle.toggle()}
        >
          {micToggle.enabled ? <MicIcon /> : <MicOffIcon />}
        </Button>
        <Button
          variant={cameraToggle.enabled ? "default" : "ghost"}
          size="icon"
          onClick={() => cameraToggle.toggle()}
        >
          {cameraToggle.enabled ? <CameraIcon /> : <CameraOffIcon />}
        </Button>
        <Button
          variant={screenshareToggle.enabled ? "default" : "ghost"}
          size="icon"
          onClick={() => screenshareToggle.toggle()}
        >
          {screenshareToggle.enabled ? (
            <ScreenShareOffIcon />
          ) : (
            <ScreenShareIcon />
          )}
        </Button>
      </div>
    </div>
  )
}

function ParticipentCard({ workspaceslug }: { workspaceslug: string }) {
  const workspace = trpc.workspace.get.useQuery({ slug: workspaceslug })
  const track = useTrackRefContext()
  const member = workspace.data?.memberships.find(
    (user) => user.id == track.participant.identity
  )
  return (
    <div
      className={`relative flex max-h-48.75 min-h-48.75 w-87 flex-row items-center justify-center overflow-hidden rounded-md border ${track.publication?.isMuted || !track.publication ? "bg-muted" : "bg-black"}`}
    >
      {!(track.publication?.isMuted || !track.publication) ? (
        <VideoTrack
          style={{
            maxHeight: 195,
          }}
        />
      ) : (
        <div className="mt-0.5 flex h-10 w-10 flex-col items-center justify-center overflow-hidden rounded-md border bg-muted">
          {member?.profilePicture ? (
            <img src={member.profilePicture} alt={member.name} />
          ) : (
            <UserIcon size={20} />
          )}
        </div>
      )}
      <div className="absolute bottom-2 left-2 rounded-md border bg-muted px-2 py-0.5">
        {member?.name}
        {track.source == Track.Source.ScreenShare && "'s screen"}
      </div>
    </div>
  )
}

function AddUserToChannel({
  channel,
  workspaceslug,
}: {
  channel: { data: any; refetch: () => Promise<unknown> }
  workspaceslug: string
}) {
  const workspace = trpc.workspace.get.useQuery({ slug: workspaceslug })
  const [user, setUser] = useState("")
  const [role, setRole] = useState<"ADMIN" | "MEMBER" | null>("MEMBER")
  const [dialogOpen, setDialogOpen] = useState(false)
  const addUserMigration = trpc.channel.addUser.useMutation({
    onSuccess: () => {
      channel.refetch()
      setDialogOpen(false)
    },
  })
  return (
    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
      <DialogTrigger
        render={
          <Button>
            <UserPlusIcon />
            Add User
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invite User to #{channel.data?.name}</DialogTitle>
        </DialogHeader>
        <Autocomplete
          value={user}
          onValueChange={setUser}
          items={workspace.data?.memberships.map((item) => {
            return { label: item.name, value: item.id }
          })}
          filter={(item, query) => {
            return item.label.toLowerCase().includes(query.toLowerCase())
          }}
        >
          <AutocompleteInput placeholder="Search..." />
          <AutocompleteContent>
            <AutocompleteEmpty>No users found.</AutocompleteEmpty>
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
        <Select value={role} onValueChange={setRole}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Role" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="MEMBER">
                <UserIcon />
                Member
              </SelectItem>
              <SelectItem value="ADMIN">
                <CrownIcon />
                Admin
              </SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
        <DialogFooter>
          <Button
            onClick={() => {
              console.log(user)
              if (channel.data)
                addUserMigration.mutate({
                  userId: user,
                  channelId: channel.data.id,
                  role: role ?? "MEMBER",
                })
            }}
          >
            <PlusIcon />
            Add User
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function CreateExternalConnection({
  channel,
}: {
  channel: { data: any; refetch: () => Promise<unknown> }
}) {
  const [workspaceSlug, setWorkspaceSlug] = useState("")
  const [dialogOpen, setDialogOpen] = useState(false)
  const addExternalConnection = trpc.channel.addExternalConnection.useMutation({
    onSuccess: () => {
      channel.refetch()
      setWorkspaceSlug("")
      setDialogOpen(false)
    },
  })
  return (
    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
      <DialogTrigger
        render={
          <Button>
            <HandshakeIcon />
            Invite Workspace
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invite a workspace to #{channel.data?.name}</DialogTitle>
        </DialogHeader>
        <Label htmlFor="external-workspace-slug">Workspace slug</Label>
        <Input
          id="external-workspace-slug"
          value={workspaceSlug}
          onChange={(event) => setWorkspaceSlug(event.target.value)}
          placeholder="e.g. acme"
          maxLength={LIMITS.workspaceSlug}
        />
        {addExternalConnection.error && (
          <p className="text-sm text-destructive">
            {addExternalConnection.error.message}
          </p>
        )}
        <DialogFooter>
          <Button
            disabled={!workspaceSlug.trim() || addExternalConnection.isPending}
            onClick={() => {
              if (channel.data)
                addExternalConnection.mutate({
                  channelId: channel.data.id,
                  workspaceSlug,
                })
            }}
          >
            <PlusIcon />
            Send Invite
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
