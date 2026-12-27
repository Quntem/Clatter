"use client"
import { trpc } from "@/lib/trpc"
import { Button } from "@workspace/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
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
  ArchiveIcon,
  CameraIcon,
  CameraOffIcon,
  ChevronDownIcon,
  ClockIcon,
  CrownIcon,
  EyeIcon,
  FileIcon,
  FingerprintIcon,
  FullscreenIcon,
  HandshakeIcon,
  Hash,
  HashIcon,
  HomeIcon,
  InfoIcon,
  Layers3Icon,
  LayoutGridIcon,
  ListEndIcon,
  LockIcon,
  LogOutIcon,
  MessageSquareIcon,
  MicIcon,
  MicOffIcon,
  MoreVerticalIcon,
  PencilIcon,
  PhoneIcon,
  PhoneOffIcon,
  PinIcon,
  PlusIcon,
  ReplyIcon,
  ScreenShareIcon,
  ScreenShareOffIcon,
  SearchIcon,
  TrashIcon,
  UserIcon,
  UserPlusIcon,
  UsersIcon,
  XIcon,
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
import {
  forgetStandaloneChannel,
  isStandaloneChannelRemembered,
  rememberStandaloneChannel,
} from "@/lib/standalone"
import {
  useParams,
  usePathname,
  useRouter,
  useSearchParams,
} from "next/navigation"
import { CreateChannelDialog } from "@/createChannelDialog"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyMedia,
  EmptyTitle,
} from "@workspace/ui/components/empty"
import { ReplyType } from "@workspace/backend/generated/prisma/enums"
import { ButtonGroup } from "@workspace/ui/components/button-group"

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
  const pinnedMessages = trpc.channel.getPinnedMessages.useQuery({
    channelId: channelid,
  })
  const [currentTab, setCurrentTab] = useState("chat")
  const [channelSettingsOpen, setChannelSettingsOpen] = useState(false)
  const [channelName, setChannelName] = useState("")
  const [channelVisibility, setChannelVisibility] = useState<
    "PUBLIC" | "PRIVATE"
  >("PUBLIC")
  const [replyType, setReplyType] = useState<ReplyType>("THREAD")
  const router = useRouter()
  const pathname = usePathname()
  const standaloneRequested = useSearchParams().get("standalone") === "1"
  const [standaloneSticky, setStandaloneSticky] = useState(false)
  const isChannelPath = /^\/client\/[^/]+\/channel\/[^/]+(?:\/|$)/.test(
    pathname
  )
  useEffect(() => {
    if (standaloneRequested && isChannelPath) {
      rememberStandaloneChannel()
      setStandaloneSticky(true)
    } else if (isChannelPath && isStandaloneChannelRemembered()) {
      setStandaloneSticky(true)
    } else if (!isChannelPath) {
      forgetStandaloneChannel()
      setStandaloneSticky(false)
    }
  }, [isChannelPath, standaloneRequested])
  const standaloneChannel =
    isChannelPath && (standaloneRequested || standaloneSticky)
  const appHomeEnabled =
    channel.data?.visibility === "APP" &&
    Boolean(
      ((channel.data.members.filter(
          (item) => item.userId !== membership.data?.id
        )[0]?.membership as { app?: { configOptions?: unknown } } | undefined
      )?.app?.configOptions as
        | { appHome?: { enabled?: boolean } }
        | undefined)?.appHome?.enabled
    )
  const hasOtherChannelTabs =
    (channel.data?.documents.length ?? 0) > 0 || appHomeEnabled
  useEffect(() => {
    const channelPath = "/client/" + workspaceslug + "/channel/" + channelid
    if (appHomeEnabled && pathname === channelPath) {
      router.replace(channelPath + "/home")
      return
    }
    const documentId = pathname.match(/\/document\/([^/]+)$/)?.[1]
    setCurrentTab(
      documentId
        ? "document_" + documentId
        : pathname.endsWith("/home")
          ? "apphome"
          : pathname.endsWith("/pinned")
            ? "pinned"
            : "chat"
    )
  }, [pathname, appHomeEnabled, channelid, workspaceslug, router])
  const settled =
    !!channel.data &&
    !channel.isPlaceholderData &&
    !workspace.isPlaceholderData &&
    !membership.isPlaceholderData
  const removeMemberMutaion = trpc.channel.removeUser.useMutation({
    onSuccess: () => {
      channel.refetch()
      workspace.refetch()
      membership.refetch()
    },
  })
  const updateMemberRole = trpc.channel.updateUserRole.useMutation({
    onSuccess: async () => {
      await Promise.all([channel.refetch(), workspace.refetch()])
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
  const updateChannel = trpc.channel.update.useMutation({
    onSuccess: async () => {
      await Promise.all([channel.refetch(), workspace.refetch()])
      setChannelSettingsOpen(false)
    },
  })
  const archiveChannel = trpc.channel.setArchived.useMutation({
    onSuccess: async (res, resvar) => {
      setArchiveChannelDialogOpen(false)
      await workspace.refetch()
      if (resvar.channelId == channel.data?.id) {
        if (channel.data?.parentChannelId) {
          router.push(
            "/client/" +
              workspaceslug +
              "/channel/" +
              channel.data?.parentChannelId
          )
        } else {
          router.push("/client/" + workspaceslug + "/channels")
        }
      } else {
        channel.refetch()
      }
    },
  })
  const deleteChannel = trpc.channel.delete.useMutation({
    onSuccess: async (res, resvar) => {
      setDeleteChannelDialogOpen(false)
      await workspace.refetch()
      if (resvar.channelId == channel.data?.id) {
        if (channel.data?.parentChannelId) {
          router.push(
            "/client/" +
              workspaceslug +
              "/channel/" +
              channel.data?.parentChannelId
          )
        } else {
          router.push("/client/" + workspaceslug + "/channels")
        }
      } else {
        channel.refetch()
      }
    },
  })
  const [deleteChannelDialogOpen, setDeleteChannelDialogOpen] = useState(false)
  const [archiveChannelDialogOpen, setArchiveChannelDialogOpen] =
    useState(false)
  const [channelActionTarget, setChannelActionTarget] = useState<{
    id: string
    name: string
  } | null>(null)
  const canEditChannel = channel.data?.members.some(
    (member) => member.userId === membership.data?.id && member.role === "ADMIN"
  )
  const openChannelSettings = () => {
    if (!channel.data) return
    setChannelName(channel.data.name)
    setChannelVisibility(
      channel.data.visibility === "PRIVATE" ? "PRIVATE" : "PUBLIC"
    )
    updateChannel.reset()
    setChannelSettingsOpen(true)
  }
  const isMember =
    channel.data?.visibility === "DIRECT" ||
    !!workspace.data?.channels.some((item) => item.id === channel.data?.id) ||
    !!channel.data?.members.some((m) => m.userId === membership.data?.id)
  const archiveTarget = channelActionTarget
    ? channel.data?.subChannels.find(
        (item) => item.id === channelActionTarget.id
      )
    : channel.data
  const actionChannelId = channelActionTarget?.id ?? channel.data?.id
  return (
    <div className="flex h-full w-full flex-row">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {standaloneChannel && (
          <div className="standalone-channel-header header relative flex h-[40px] w-full flex-row items-center border-b-1 bg-muted">
            <Button
              variant={"ghost"}
              className="absolute left-[50%] translate-x-[-50%]"
            >
              {settled &&
              channel.data &&
              (channel.data.workspaceId !== workspace.data?.id ||
                channel.data.externalConnections.length > 0) ? (
                <HandshakeIcon />
              ) : channel.data?.visibility == "PRIVATE" ? (
                <LockIcon />
              ) : channel.data?.visibility == "DIRECT" ? (
                <UserIcon />
              ) : channel.data?.visibility == "APP" ? (
                <LayoutGridIcon />
              ) : (
                <HashIcon />
              )}
              {!settled
                ? ""
                : channel.data?.visibility !== "DIRECT" &&
                    channel.data?.visibility !== "APP"
                  ? channel.data?.name
                  : channel.data?.members.filter(
                      (item) => item.userId !== membership.data?.id
                    )[0]?.membership.name}
            </Button>
          </div>
        )}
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
                  ) : channel.data?.visibility == "APP" ? (
                    <LayoutGridIcon />
                  ) : (
                    <HashIcon />
                  )}
                  {!settled
                    ? ""
                    : channel.data?.visibility !== "DIRECT" &&
                        channel.data?.visibility !== "APP"
                      ? channel.data?.name
                      : channel.data?.members.filter(
                          (item) => item.userId !== membership.data?.id
                        )[0]?.membership.name}
                </Button>
              }
            />
            <DialogContent className="flex h-[700px] max-h-[700px] w-[500px]! max-w-[500px]! flex-col gap-0 overflow-hidden p-0">
              <DialogHeader className="shrink! p-4 pb-2">
                <DialogTitle>
                  {channel.data?.visibility === "DIRECT"
                    ? (channel.data.members.find(
                        (item) => item.userId !== membership.data?.id
                      )?.membership.name ?? "")
                    : "#" + (channel.data?.name || "")}
                  {/* #{channel?.data?.name || ""} */}
                </DialogTitle>
              </DialogHeader>
              <Tabs className="h-full! flex-1! gap-0">
                <div className="flex h-auto w-full flex-row border-b px-2">
                  <TabsList variant={"line"}>
                    <TabsTrigger value={"about"}>
                      <InfoIcon />
                      About
                    </TabsTrigger>
                    {channel.data?.visibility !== "DIRECT" &&
                      channel.data?.visibility !== "APP" && (
                        <TabsTrigger value={"members"}>
                          <UsersIcon />
                          Members
                        </TabsTrigger>
                      )}
                    {channel.data?.visibility !== "DIRECT" &&
                      channel.data?.visibility !== "APP" && (
                        <TabsTrigger value={"external"}>
                          <HandshakeIcon />
                          External
                        </TabsTrigger>
                      )}
                    {channel.data?.visibility !== "DIRECT" &&
                      channel.data?.visibility !== "APP" &&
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
                  className="flex flex-col gap-4 p-4"
                >
                  {/* <div className="flex flex-row items-center">
                                <div className="text-lg font-medium">
                                    Channel Info
                                </div>
                            </div> */}
                  <ItemGroup className="gap-0 overflow-hidden rounded-lg border-1">
                    <Item className="">
                      <ItemMedia variant={"icon"}>
                        <FingerprintIcon />
                      </ItemMedia>
                      <ItemContent>
                        <ItemTitle>Channel ID</ItemTitle>
                        <ItemDescription>{channel.data?.id}</ItemDescription>
                      </ItemContent>
                    </Item>
                    <Separator />
                    {channel.data?.visibility !== "DIRECT" &&
                      channel.data?.visibility !== "APP" && (
                        <>
                          <Item className="">
                            <ItemMedia variant={"icon"}>
                              <Hash />
                            </ItemMedia>
                            <ItemContent>
                              <ItemTitle>Channel Name</ItemTitle>
                              <ItemDescription className="flex flex-row items-center">
                                <p>{channel.data?.name}</p>
                                <div className="flex-1" />
                                {canEditChannel && (
                                  <Button
                                    variant={"link"}
                                    size="sm"
                                    className="p-0"
                                    onClick={openChannelSettings}
                                  >
                                    <PencilIcon />
                                    Edit
                                  </Button>
                                )}
                              </ItemDescription>
                            </ItemContent>
                          </Item>
                          <Separator />
                        </>
                      )}
                    <Item className="">
                      <ItemMedia variant={"icon"}>
                        <EyeIcon />
                      </ItemMedia>
                      <ItemContent>
                        <ItemTitle>Channel Visibility</ItemTitle>
                        <ItemDescription className="flex flex-row items-center">
                          <p>{channel.data?.visibility}</p>
                          <div className="flex-1" />
                          {canEditChannel &&
                            channel.data?.visibility !== "DIRECT" &&
                            channel.data?.visibility !== "APP" && (
                              <Button
                                variant={"link"}
                                size="sm"
                                className="p-0"
                                onClick={openChannelSettings}
                              >
                                <PencilIcon />
                                Edit
                              </Button>
                            )}
                        </ItemDescription>
                      </ItemContent>
                    </Item>
                    <Separator />
                    <Item className="">
                      <ItemMedia variant={"icon"}>
                        <ReplyIcon />
                      </ItemMedia>
                      <ItemContent>
                        <ItemTitle>Reply Type</ItemTitle>
                        <ItemDescription className="flex flex-row items-center">
                          <p>{channel.data?.replyType}</p>
                          <div className="flex-1" />
                          {canEditChannel && (
                            <Button
                              variant={"link"}
                              size="sm"
                              className="p-0"
                              onClick={openChannelSettings}
                            >
                              <PencilIcon />
                              Edit
                            </Button>
                          )}
                        </ItemDescription>
                      </ItemContent>
                    </Item>
                    <Separator />
                    <Item className="">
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
                  </ItemGroup>
                  {isMember && (
                    <ButtonGroup className="w-full">
                      <Button
                        className="flex-1"
                        variant={"destructive"}
                        onClick={() => {
                          const memberId = channel.data?.members.find(
                            (member) =>
                              member.membership.userId ==
                              membership.data?.userId
                          )?.id
                          if (memberId)
                            removeMemberMutaion.mutate({
                              membershipId: memberId,
                            })
                        }}
                      >
                        <LogOutIcon />
                        Leave Channel
                      </Button>
                      {canEditChannel &&
                        channel.data?.visibility !== "DIRECT" &&
                        channel.data?.visibility !== "APP" && (
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              render={
                                <Button variant={"destructive"}>
                                  <ChevronDownIcon />
                                </Button>
                              }
                            />
                            <DropdownMenuContent className="w-auto">
                              <DropdownMenuGroup>
                                <DropdownMenuLabel>
                                  Admin Actions
                                </DropdownMenuLabel>
                                <DropdownMenuItem
                                  onClick={() => {
                                    setChannelActionTarget(null)
                                    setArchiveChannelDialogOpen(true)
                                  }}
                                >
                                  <ArchiveIcon />
                                  {channel.data?.archived
                                    ? "Unarchive Channel"
                                    : "Archive Channel"}
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  variant="destructive"
                                  onClick={() => {
                                    setChannelActionTarget(null)
                                    setDeleteChannelDialogOpen(true)
                                  }}
                                >
                                  <TrashIcon />
                                  Delete Channel
                                </DropdownMenuItem>
                              </DropdownMenuGroup>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                    </ButtonGroup>
                  )}
                </TabsContent>
                <TabsContent
                  value={"members"}
                  className="flex flex-col gap-4 p-4"
                >
                  <Item className="rounded-lg border-1 border-border">
                    <ItemMedia variant={"icon"}>
                      <UsersIcon />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>Members</ItemTitle>
                      <ItemDescription>
                        Manage members in your channel. you can add or remove
                        members from this channel
                      </ItemDescription>
                    </ItemContent>
                  </Item>
                  <ItemGroup className="gap-0 overflow-hidden rounded-lg border">
                    {channel.data?.members.length == 0 && (
                      <Empty className="gap-2">
                        <EmptyMedia variant={"icon"} className="border-1">
                          <UsersIcon />
                        </EmptyMedia>
                        <EmptyContent className="gap-1">
                          <EmptyTitle>No Members Here</EmptyTitle>
                          <EmptyDescription>
                            No-one is in this channel, you will be the first.
                          </EmptyDescription>
                        </EmptyContent>
                      </Empty>
                    )}
                    {channel.data?.members.map((item, index) => {
                      return (
                        <div key={item.id}>
                          {index !== 0 && <Separator />}
                          <Item
                            className="flex rounded-none py-1 hover:bg-foreground/5"
                            onClick={() => {
                              router.push(
                                "/client/" +
                                  workspaceslug +
                                  "/directory/user/" +
                                  item.membership.id
                              )
                            }}
                          >
                            <ItemMedia variant={"icon"}>
                              {item.role == "ADMIN" ? (
                                <CrownIcon />
                              ) : (
                                <UserIcon />
                              )}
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
                                    <Button
                                      size="icon"
                                      variant={"ghost"}
                                      onClick={(event) =>
                                        event.stopPropagation()
                                      }
                                    >
                                      <MoreVerticalIcon />
                                    </Button>
                                  }
                                />
                                <DropdownMenuContent className={"w-full"}>
                                  {canEditChannel && (
                                    <>
                                      {item.role !== "MEMBER" && (
                                        <DropdownMenuItem
                                          disabled={updateMemberRole.isPending}
                                          onClick={(event) => {
                                            event.stopPropagation()
                                            updateMemberRole.mutate({
                                              membershipId: item.id,
                                              role: "MEMBER",
                                            })
                                          }}
                                        >
                                          <UserIcon /> Make member
                                        </DropdownMenuItem>
                                      )}
                                      {item.role !== "ADMIN" && (
                                        <DropdownMenuItem
                                          disabled={updateMemberRole.isPending}
                                          onClick={(event) => {
                                            event.stopPropagation()
                                            updateMemberRole.mutate({
                                              membershipId: item.id,
                                              role: "ADMIN",
                                            })
                                          }}
                                        >
                                          <CrownIcon /> Make admin
                                        </DropdownMenuItem>
                                      )}
                                    </>
                                  )}
                                  <DropdownMenuItem
                                    variant="destructive"
                                    disabled={removeMemberMutaion.isPending}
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
                  {isMember && (
                    <AddUserToChannel
                      channel={channel}
                      workspaceslug={workspaceslug}
                    />
                  )}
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
                  <Item className="rounded-lg border-1 border-border">
                    <ItemMedia variant={"icon"}>
                      <HandshakeIcon />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>External Connections</ItemTitle>
                      <ItemDescription>
                        External Connections allow you to share this channel
                        with other workspaces, without inviting them into your
                        whole workspace
                      </ItemDescription>
                    </ItemContent>
                  </Item>
                  <ItemGroup className="gap-0 overflow-hidden rounded-lg border">
                    {channel.data?.externalConnections.length == 0 && (
                      <Empty className="gap-2">
                        <EmptyMedia variant={"icon"} className="border-1">
                          <HandshakeIcon />
                        </EmptyMedia>
                        <EmptyContent className="gap-1">
                          <EmptyTitle>No External Connections</EmptyTitle>
                          <EmptyDescription>Create one below</EmptyDescription>
                        </EmptyContent>
                      </Empty>
                    )}
                    {channel.data?.externalConnections.map((item, index) => {
                      return (
                        <div key={item.id}>
                          {index !== 0 && <Separator />}
                          <Item className="flex rounded-none py-1 hover:bg-foreground/5">
                            <ItemMedia variant={"icon"}>
                              {item.accepted ? (
                                <HandshakeIcon />
                              ) : (
                                <ClockIcon />
                              )}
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
                                    <Button
                                      size="icon"
                                      variant={"ghost"}
                                      onClick={(event) =>
                                        event.stopPropagation()
                                      }
                                    >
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
                  {isMember && <CreateExternalConnection channel={channel} />}
                </TabsContent>
                <TabsContent
                  value={"subchannels"}
                  className="flex flex-col gap-4 p-4"
                >
                  <Item className="rounded-lg border-1 border-border">
                    <ItemMedia variant={"icon"}>
                      <ListEndIcon />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>Subchannels</ItemTitle>
                      <ItemDescription>
                        Subchannels allow you to create new channels inside of
                        an existing channel. Use them to keep related channels
                        organised together
                      </ItemDescription>
                    </ItemContent>
                  </Item>
                  <ItemGroup className="gap-0 overflow-hidden rounded-lg border">
                    {channel.data?.subChannels.length == 0 && (
                      <Empty className="gap-2">
                        <EmptyMedia variant={"icon"} className="border-1">
                          <ListEndIcon />
                        </EmptyMedia>
                        <EmptyContent className="gap-1">
                          <EmptyTitle>No Subchannels</EmptyTitle>
                          <EmptyDescription>Create one below</EmptyDescription>
                        </EmptyContent>
                      </Empty>
                    )}
                    {[...(channel.data?.subChannels ?? [])]
                      .sort((a, b) => Number(a.archived) - Number(b.archived))
                      .map((item, index) => {
                        return (
                          <div key={item.id}>
                            {index !== 0 && <Separator />}
                            <Item className="flex rounded-none py-1 hover:bg-foreground/5">
                              <ItemMedia variant={"icon"}>
                                {item.archived ? (
                                  <ArchiveIcon />
                                ) : (
                                  <ListEndIcon />
                                )}
                              </ItemMedia>
                              <ItemContent>
                                <ItemTitle>
                                  <button
                                    type="button"
                                    className="text-left hover:underline"
                                    onClick={() => {
                                      router.push(
                                        "/client/" +
                                          workspaceslug +
                                          "/channel/" +
                                          item.id
                                      )
                                    }}
                                  >
                                    {item.name}
                                  </button>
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
                                  <DropdownMenuContent className={"w-auto"}>
                                    {canEditChannel && (
                                      <>
                                        <DropdownMenuItem
                                          onClick={() => {
                                            setChannelActionTarget({
                                              id: item.id,
                                              name: item.name,
                                            })
                                            setArchiveChannelDialogOpen(true)
                                          }}
                                        >
                                          <ArchiveIcon />{" "}
                                          {item.archived
                                            ? "Unarchive Subchannel"
                                            : "Archive Subchannel"}
                                        </DropdownMenuItem>
                                        <DropdownMenuItem
                                          variant="destructive"
                                          onClick={() => {
                                            setChannelActionTarget({
                                              id: item.id,
                                              name: item.name,
                                            })
                                            setDeleteChannelDialogOpen(true)
                                          }}
                                        >
                                          <TrashIcon /> Delete Subchannel
                                        </DropdownMenuItem>
                                      </>
                                    )}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </ItemActions>
                            </Item>
                          </div>
                        )
                      })}
                  </ItemGroup>
                  {isMember && (
                    <Button onClick={() => setCreateSubchannelOpen(true)}>
                      <PlusIcon />
                      Create Subchannel
                    </Button>
                  )}
                  <CreateChannelDialog
                    workspace={workspace}
                    open={createSubchannelOpen}
                    setOpen={setCreateSubchannelOpen}
                    parentChannelId={channel.data?.id}
                    onCreated={channel.refetch}
                  />
                </TabsContent>
              </Tabs>
            </DialogContent>
          </Dialog>
          {(hasOtherChannelTabs || (pinnedMessages.data?.length ?? 0) > 0) && (
            <>
              <div className="mx-2 mr-3 h-5 w-px bg-border" />
              <Tabs
                className="h-12.5! self-stretch p-0"
                value={currentTab}
                onValueChange={(value) => {
                  setCurrentTab(value)
                  const channelPath =
                    "/client/" + workspaceslug + "/channel/" + channelid
                  router.push(
                    value === "apphome"
                      ? channelPath + "/home"
                      : value === "pinned"
                        ? channelPath + "/pinned"
                        : value === "chat"
                          ? channelPath + (appHomeEnabled ? "/chat" : "")
                          : channelPath +
                            "/document/" +
                            value.replace("document_", "")
                  )
                }}
              >
                <TabsList variant="line" className="h-12.5! gap-2 p-0! pb-0!">
                  {appHomeEnabled && (
                    <TabsTrigger
                      value="apphome"
                      className="top-0 h-12.5 items-center after:bottom-0!"
                    >
                      <HomeIcon className="size-4" />
                      Home
                    </TabsTrigger>
                  )}
                  <TabsTrigger
                    value="chat"
                    className="top-0 h-12.5 items-center after:bottom-0!"
                  >
                    <MessageSquareIcon className="size-4" />
                    Chat
                  </TabsTrigger>
                  {channel.data?.documents.map((doc) => {
                    return (
                      <TabsTrigger
                        key={doc.id}
                        value={"document_" + doc.id}
                        className="top-0 h-12.5 items-center after:bottom-0!"
                      >
                        <FileIcon className="size-4" />
                        {doc.name}
                      </TabsTrigger>
                    )
                  })}
                  {(pinnedMessages.data?.length ?? 0) > 0 && (
                    <TabsTrigger
                      value="pinned"
                      className="top-0 h-12.5 items-center after:bottom-0!"
                    >
                      <PinIcon className="size-4" />
                      Pinned
                    </TabsTrigger>
                  )}
                </TabsList>
              </Tabs>
            </>
          )}
          {/* <p className="text-sm text-muted-foreground ml-2">Channel Description</p> */}
          <div className="flex-1" />
          {channel.data?.visibility !== "APP" && (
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
          )}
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
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">{children}</div>
      </div>
      <div id="channel-replies-panel-slot" className="contents" />
      <Dialog
        open={deleteChannelDialogOpen}
        onOpenChange={(open) => {
          setDeleteChannelDialogOpen(open)
          if (!open) setChannelActionTarget(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Delete #{channelActionTarget?.name ?? channel.data?.name}
            </DialogTitle>
            <DialogDescription>This action cannot be undone</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant={"outline"}
              onClick={() => setDeleteChannelDialogOpen(false)}
            >
              <XIcon />
              Cancel
            </Button>
            <Button
              variant={"destructive"}
              onClick={() => {
                if (!actionChannelId) return
                deleteChannel.mutate({
                  channelId: actionChannelId,
                })
              }}
            >
              <TrashIcon />
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog
        open={archiveChannelDialogOpen}
        onOpenChange={(open) => {
          setArchiveChannelDialogOpen(open)
          if (!open) setChannelActionTarget(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {archiveTarget?.archived ? "Unarchive" : "Archive"} #
              {channelActionTarget?.name ?? channel.data?.name}
            </DialogTitle>
            <DialogDescription>
              {archiveTarget?.archived
                ? "This channel will be restored to the active channel list"
                : "You can restore this channel at any time"}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant={"outline"}
              onClick={() => setArchiveChannelDialogOpen(false)}
            >
              <XIcon />
              Cancel
            </Button>
            <Button
              variant={"default"}
              onClick={() => {
                if (!actionChannelId) return
                archiveChannel.mutate({
                  channelId: actionChannelId,
                  archived: !archiveTarget?.archived,
                })
              }}
            >
              <ArchiveIcon />
              {archiveTarget?.archived ? "Unarchive" : "Archive"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={channelSettingsOpen} onOpenChange={setChannelSettingsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Channel settings</DialogTitle>
            <DialogDescription>
              Change settings about this channel
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            {channel.data?.visibility !== "DIRECT" &&
              channel.data?.visibility !== "APP" && (
                <div className="flex flex-col gap-2">
                  <Label htmlFor="channel-name">Channel name</Label>
                  <Input
                    id="channel-name"
                    value={channelName}
                    maxLength={LIMITS.channelName}
                    onChange={(event) => setChannelName(event.target.value)}
                  />
                  <p className="text-sm text-muted-foreground">
                    Use one word; spaces aren’t allowed.
                  </p>
                </div>
              )}
            {channel.data?.visibility !== "DIRECT" &&
              channel.data?.visibility !== "APP" && (
                <div className="flex flex-col gap-2">
                  <Label htmlFor="channel-visibility">Visibility</Label>
                  <Select
                    value={channelVisibility}
                    onValueChange={(value) => {
                      if (value === "PUBLIC" || value === "PRIVATE")
                        setChannelVisibility(value)
                    }}
                  >
                    <SelectTrigger id="channel-visibility" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="PUBLIC">Public</SelectItem>
                        <SelectItem value="PRIVATE">Private</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>
              )}
            <div className="flex flex-col gap-2">
              <Label htmlFor="channel-visibility">Reply Type</Label>
              <Select
                value={replyType}
                onValueChange={(value) => {
                  if (value === "THREAD" || value === "DIRECT")
                    setReplyType(value)
                }}
              >
                <SelectTrigger id="channel-visibility" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="THREAD">Threaded</SelectItem>
                    <SelectItem value="DIRECT">Direct</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            {updateChannel.error && (
              <p className="text-sm text-destructive">
                {updateChannel.error.message}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setChannelSettingsOpen(false)}
            >
              Cancel
            </Button>
            <Button
              disabled={
                updateChannel.isPending ||
                !channelName.trim() ||
                channelName.trim() === "#"
              }
              onClick={() =>
                updateChannel.mutate({
                  channelId: channelid,
                  name: channelName.trim(),
                  visibility: channelVisibility,
                  replyType,
                })
              }
            >
              {updateChannel.isPending ? "Saving…" : "Save changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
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
  const router = useRouter()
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
        <div className="h-[20px] w-[1px] rounded-lg bg-border" />
        <Button
          variant={"ghost"}
          size="icon"
          onClick={() =>
            router.push("/client/" + workspaceslug + "/meetingfull")
          }
        >
          <FullscreenIcon />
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
