"use client"
import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from "@workspace/ui/components/dropdown-menu"
import {
  SidebarHeader,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenuButton,
  SidebarGroupLabel,
  Sidebar,
  SidebarFooter,
} from "@workspace/ui/components/sidebar"
import {
  ChevronDownIcon,
  UserIcon,
  UserPlusIcon,
  WrenchIcon,
  UsersIcon,
  ExternalLinkIcon,
  SettingsIcon,
  SquarePenIcon,
  BookUserIcon,
  HashIcon,
  LockIcon,
  HandshakeIcon,
  ShieldXIcon,
  InfoIcon,
  Bell,
  EllipsisIcon,
  AppWindowIcon,
  PhoneOffIcon,
  MicIcon,
  CameraIcon,
  MicOffIcon,
  CameraOffIcon,
  ListEndIcon,
  FileIcon,
  PinIcon,
  PinOffIcon,
  LayoutGridIcon,
  CodeIcon,
  PlusCircleIcon,
  TextCursorInputIcon,
  XIcon,
  SaveIcon,
  BookmarkIcon,
} from "lucide-react"
import { Fragment, use, useEffect, useRef, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import {
  forgetStandaloneChannel,
  isStandaloneChannelRemembered,
  rememberStandaloneChannel,
} from "@/lib/standalone"
import { useAuthContext } from "@/lib/auth"
import { InviteUserDialog } from "@/components/client/inviteUserDialog"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyMedia,
  EmptyTitle,
} from "@workspace/ui/components/empty"
import { CreateChannelDialog } from "@/createChannelDialog"
import { UserSettingsDialog } from "@/components/client/userSettings"
import {
  useMembership,
  useReadyNavigation,
  useWorkspace,
  useWorkspaceHeartbeat,
} from "@/lib/queries"
import { useApplyWorkspaceTheme } from "@/lib/workspaceTheme"
import { usePageTitle } from "@/lib/pageTitle"
import { AdBanner } from "@/components/client/AdBanner"
import { trpc } from "@/lib/trpc"
import { skipToken } from "@tanstack/react-query"
import {
  useConnectionState,
  useParticipants,
  useRoomContext,
  useTrackToggle,
} from "@livekit/components-react"
import { ConnectionState, Track } from "livekit-client"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { Drawer, DrawerContent } from "@workspace/ui/components/drawer"
import { WorkspaceSwitcherSidebar } from "@/components/client/WorkspaceSwitcher"
import { useSidebar } from "@workspace/ui/components/sidebar"
import {
  MentionPreview,
  NotificationCenter,
} from "@/components/client/NotificationCenter"
import { CreateDocumentDialog } from "@/createDocumentDialog"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@workspace/ui/components/dialog"
import { Input } from "@workspace/ui/components/input"

function UnreadBadge({ count }: { count?: number }) {
  const [shown, setShown] = useState(count ?? 0)
  const [mounted, setMounted] = useState(!!count)
  useEffect(() => {
    if (count) {
      setShown(count)
      setMounted(true)
      return
    }
    const timeout = setTimeout(() => setMounted(false), 150)
    return () => clearTimeout(timeout)
  }, [count])
  if (!mounted) return null
  return (
    <span
      className={`ml-auto flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-red-500 px-1.5 text-[11px] font-semibold text-white duration-150 fill-mode-forwards ${
        count
          ? "animate-in zoom-in-50 fade-in"
          : "animate-out zoom-out-50 fade-out"
      }`}
    >
      {shown > 99 ? "99+" : shown}
    </span>
  )
}

export function WorkspaceSidebar({
  params,
}: {
  params: Promise<{ workspaceslug: string }>
}) {
  const router = useRouter()
  const pathname = usePathname()
  const { workspaceslug } = use(params)
  const [isDesktopApp, setIsDesktopApp] = useState(false)
  useEffect(() => {
    setIsDesktopApp(Boolean(window.clatterDesktop))
  }, [])
  const openChannelWindow = (channelId: string) => {
    const url = new URL(
      `/client/${workspaceslug}/channel/${channelId}`,
      window.location.origin
    )
    url.searchParams.set("standalone", "1")
    window.open(url.toString(), "_blank", "popup,width=1200,height=850")
  }
  const [userSettingsDialogOpen, setUserSettingsDialogOpen] = useState(false)
  const [createChannelDialogOpen, setCreateChannelDialogOpen] = useState(false)
  const [createDocumentDialogOpen, setCreateDocumentDialogOpen] = useState(false)
  const [inviteUserDialogOpen, setInviteUserDialogOpen] = useState(false)
  const [pendingPath, setPendingPath] = useState<string | null>(null)
  useEffect(() => {
    setPendingPath(null)
  }, [pathname])
  const activePath = pendingPath ?? pathname
  const goTo = (path: string, navigate: () => unknown) => {
    setPendingPath(path)
    navigate()
  }
  const workspace = useWorkspace(workspaceslug)
  const auth = useAuthContext()
  const nav = useReadyNavigation()
  const membership = useMembership(workspace.data?.id)
  useWorkspaceHeartbeat(workspace.data?.id)
  usePageTitle(workspace.isError || membership.isError ? "Unknown" : false)
  const lkroom = useRoomContext()
  const connectionState = useConnectionState(lkroom)
  const utils = trpc.useUtils()
  const workspaceId = workspace.data?.id
  const modifyPinned = trpc.channel.modifyPinned.useMutation({
    onSuccess: () => {
      membership.refetch()
    },
  })
  const unread = trpc.channel.unreadCounts.useQuery(
    workspaceId ? { workspaceId } : skipToken,
    { refetchInterval: 30000 }
  )
  const [previews, setPreviews] = useState<Record<string, MentionPreview>>({})
  const [notifPermission, setNotifPermission] = useState<
    NotificationPermission | "unsupported"
  >("unsupported")
  useEffect(() => {
    setNotifPermission(
      typeof Notification === "undefined"
        ? "unsupported"
        : Notification.permission
    )
  }, [])
  const editStatusMessage = trpc.workspace.editStatusMessage.useMutation({
    onSuccess: () => {
      membership.refetch()
    }
  })
  trpc.channel.listenMentions.useSubscription(
    workspaceId ? { workspaceId } : skipToken,
    {
      onData: (ev) => {
        utils.channel.unreadCounts.invalidate()
        setPreviews((prev) => ({
          ...prev,
          [ev.channelId]: { sender: ev.sender, preview: ev.preview },
        }))
        if (
          pathname === `/client/${workspaceslug}/channel/${ev.channelId}` &&
          !document.hidden
        )
          return
        if (
          typeof Notification === "undefined" ||
          Notification.permission !== "granted"
        )
          return
        const n = new Notification(
          ev.direct ? ev.sender : `${ev.sender} in #${ev.channelName}`,
          {
            body: ev.preview,
            tag: ev.channelId,
          }
        )
        n.onclick = () => {
          window.focus()
          router.push(`/client/${workspaceslug}/channel/${ev.channelId}`)
          n.close()
        }
      },
    }
  )
  const [statusMessageEditDialogOpen, setStatusMessageEditDialogOpen] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  useEffect(() => {
    if (!membership.data) return
    if (statusMessage === null) {
      setStatusMessage(membership.data?.statusMessage)
    }
  }, [membership])
  if (workspace.isError || membership.isError) {
    const error = workspace.error ?? membership.error
    const noAccess =
      error?.data?.code === "UNAUTHORIZED" || error?.data?.code === "FORBIDDEN"
    return (
      <div className="flex h-full w-full flex-col items-center justify-center">
        <Empty>
          <EmptyMedia variant={"icon"}>
            <ShieldXIcon />
          </EmptyMedia>
          <EmptyContent>
            <EmptyTitle>
              {noAccess ? "No access to this workspace" : "Error"}
            </EmptyTitle>
            <EmptyDescription>
              {noAccess
                ? `${auth.authState?.data?.user.email ?? "This account"} isn't an active member of this workspace.`
                : error?.message}
            </EmptyDescription>
            <div className="flex flex-row gap-2">
              <Button
                variant={"outline"}
                onClick={() => {
                  workspace.refetch()
                  membership.refetch()
                }}
              >
                Try again
              </Button>
              <Button onClick={() => router.replace("/client")}>
                Back to workspaces
              </Button>
            </div>
          </EmptyContent>
        </Empty>
      </div>
    )
  }
  return (
    <>
      {workspace.data && <UserSettingsDialog
        open={userSettingsDialogOpen}
        setOpen={setUserSettingsDialogOpen}
        workspace={workspace}
      />}
      <CreateChannelDialog
        open={createChannelDialogOpen}
        setOpen={setCreateChannelDialogOpen}
        workspace={workspace}
      />
      <CreateDocumentDialog
        open={createDocumentDialogOpen}
        setOpen={setCreateDocumentDialogOpen}
        workspace={workspace}
      />
      <InviteUserDialog
        open={inviteUserDialogOpen}
        setOpen={setInviteUserDialogOpen}
        workspace={workspace}
      />
      <Dialog open={statusMessageEditDialogOpen} onOpenChange={setStatusMessageEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Set Status
            </DialogTitle>
            <DialogDescription>This only applies to {workspace.data?.name}</DialogDescription>
          </DialogHeader>
          <Input placeholder="Enter Status Message" value={statusMessage ?? ""} onChange={ev => setStatusMessage(ev.target.value)} />
          <DialogFooter>
            <Button variant={"outline"} onClick={() => setStatusMessageEditDialogOpen(false)}>
              <XIcon /> Cancel
            </Button>
            <Button onClick={() => {
              if (!workspace.data) return
              editStatusMessage.mutateAsync({
                workspaceId: workspace.data.id,
                statusMessage: statusMessage == "" ? null : statusMessage
              })
              setStatusMessageEditDialogOpen(false)
            }}>
              <SaveIcon />
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Sidebar collapsible="none" className="w-75 shrink-0 border-r">
        <SidebarHeader className="flex h-12.5 flex-row border-b">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button variant={"ghost"}>
                  {workspace.data?.name}
                  <ChevronDownIcon />
                </Button>
              }
            />
            <DropdownMenuContent className="w-auto" align={"start"}>
              <DropdownMenuItem
                disabled={membership.data?.role == "MEMBER"}
                onClick={() => setInviteUserDialogOpen(true)}
              >
                <UserPlusIcon />
                Invite User
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <WrenchIcon />
                  Server Admin
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuItem
                    disabled={membership.data?.role == "MEMBER"}
                    onClick={() =>
                      router.push(
                        `/admin/${workspaceslug}/external-connections`
                      )
                    }
                  >
                    <HandshakeIcon />
                    External Connections
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => {
                      window.open(
                        "/admin/" + workspaceslug + "/channels",
                        "_blank"
                      )
                    }}
                  >
                    <HashIcon />
                    Channels
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => {
                      window.open(
                        "/admin/" + workspaceslug + "/workspace-info",
                        "_blank"
                      )
                    }}
                  >
                    <InfoIcon />
                    Workspace Info
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => {
                      window.open(
                        "/admin/" + workspaceslug + "/users",
                        "_blank"
                      )
                    }}
                  >
                    <UsersIcon />
                    Users
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => {
                      window.open("/admin/" + workspaceslug, "_blank")
                    }}
                  >
                    <ExternalLinkIcon />
                    Admin Center
                  </DropdownMenuItem>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuItem
                disabled={membership.data?.role == "MEMBER"}
                onClick={() => {
                  window.open("/developer/" + workspaceslug, "_blank")
                }}
              >
                <CodeIcon />
                Developer Portal
              </DropdownMenuItem>
              {notifPermission === "default" && (
                <DropdownMenuItem
                  onClick={() =>
                    Notification.requestPermission().then(setNotifPermission)
                  }
                >
                  <Bell />
                  Enable Notifs (Beta)
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setStatusMessageEditDialogOpen(true)}>
                <TextCursorInputIcon />
                Set Status
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setUserSettingsDialogOpen(true)}>
                <SettingsIcon />
                User Settings
              </DropdownMenuItem>
              {/* <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive">
                            <LogOutIcon />Log Out
                        </DropdownMenuItem> */}
            </DropdownMenuContent>
          </DropdownMenu>
          <div className="flex-1" />
          <NotificationCenter
            channels={workspace.data?.channels ?? []}
            selfId={membership.data?.id}
            unread={unread.data}
            previews={previews}
            onOpen={(channelId) =>
              goTo(`/client/${workspaceslug}/channel/${channelId}`, () =>
                nav.toChannel(workspaceslug, channelId)
              )
            }
          />
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button size={"icon"} variant={"ghost"}>
                  {/* <SquarePenIcon /> */}
                  <PlusCircleIcon />
                </Button>
              }
            />
            <DropdownMenuContent className="w-full">
              {/* <DropdownMenuItem>
                            <PencilIcon /> Compose
                        </DropdownMenuItem> */}
              <DropdownMenuItem
                onClick={() => setCreateChannelDialogOpen(true)}
              >
                <HashIcon /> Create Channel
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => setCreateDocumentDialogOpen(true)}
              >
                <FileIcon /> Create Document
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent className="flex flex-col gap-0">
              <SidebarMenuButton
                onClick={() =>
                  goTo(`/client/${workspaceslug}/directory`, () =>
                    router.push(`/client/${workspaceslug}/directory`)
                  )
                }
                isActive={activePath == `/client/${workspaceslug}/directory`}
              >
                <BookUserIcon />
                Directory
              </SidebarMenuButton>
              <SidebarMenuButton
                onClick={() =>
                  goTo(`/client/${workspaceslug}/apps`, () =>
                    router.push(`/client/${workspaceslug}/apps`)
                  )
                }
                isActive={activePath == `/client/${workspaceslug}/apps`}
              >
                <LayoutGridIcon />
                Apps
              </SidebarMenuButton>
              <SidebarMenuButton
                onClick={() =>
                  goTo(`/client/${workspaceslug}/documents`, () =>
                    router.push(`/client/${workspaceslug}/documents`)
                  )
                }
                isActive={activePath == `/client/${workspaceslug}/documents`}
              >
                <FileIcon />
                Documents
              </SidebarMenuButton>
              <SidebarMenuButton
                onClick={() =>
                  goTo(`/client/${workspaceslug}/channels`, () =>
                    router.push(`/client/${workspaceslug}/channels`)
                  )
                }
                isActive={activePath == `/client/${workspaceslug}/channels`}
              >
                <HashIcon />
                All Channels
              </SidebarMenuButton>
              <SidebarMenuButton
                onClick={() =>
                  goTo(`/client/${workspaceslug}/saved`, () =>
                    router.push(`/client/${workspaceslug}/saved`)
                  )
                }
                isActive={activePath == `/client/${workspaceslug}/saved`}
              >
                <BookmarkIcon />
                Saved
              </SidebarMenuButton>
            </SidebarGroupContent>
          </SidebarGroup>
          {membership.data?.channels.filter((ch) => ch.pinned).length !== 0 && (
            <SidebarGroup>
              <SidebarGroupLabel>Pinned</SidebarGroupLabel>
              <SidebarGroupContent>
                {membership.data?.channels
                  .filter((channel) => channel.pinned)
                  .map((channel) => channel.channel)
                  .sort(
                    (a, b) =>
                      a.name.localeCompare(b.name) || a.id.localeCompare(b.id)
                  )
                  .map((channel) => {
                    return (
                      <Fragment key={channel.id}>
                        <div className="group/channel-item relative">
                          <SidebarMenuButton
                            className="pr-8"
                            onClick={() =>
                              goTo(
                                `/client/${workspaceslug}/channel/${channel.id}`,
                                () => nav.toChannel(workspaceslug, channel.id)
                              )
                            }
                            isActive={
                              activePath ==
                              `/client/${workspaceslug}/channel/${channel.id}`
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
                            <span
                              className="min-w-0 flex-1 truncate"
                              title={channel.name}
                            >
                              {channel.name}
                            </span>
                            <UnreadBadge count={unread.data?.[channel.id]} />
                          </SidebarMenuButton>
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              render={
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`More options for ${channel.name}`}
                                  className="absolute top-1 right-1 size-6 opacity-0 group-focus-within/channel-item:opacity-100 group-hover/channel-item:opacity-100"
                                >
                                  <EllipsisIcon />
                                </Button>
                              }
                            />
                            <DropdownMenuContent className="w-auto">
                              {isDesktopApp && <DropdownMenuItem
                                onClick={() => openChannelWindow(channel.id)}
                              >
                                <AppWindowIcon /> Open in New Window
                              </DropdownMenuItem>}
                              <DropdownMenuItem
                                onClick={() => {
                                  modifyPinned.mutate({
                                    channelId: channel.id,
                                    pinnedState:
                                      !membership.data?.channels.find(
                                        (ch) => ch.channelId == channel.id
                                      )?.pinned,
                                  })
                                }}
                              >
                                {!membership.data?.channels.find(
                                  (ch) => ch.channelId == channel.id
                                )?.pinned ? (
                                  <>
                                    <PinIcon /> Pin Channel
                                  </>
                                ) : (
                                  <>
                                    <PinOffIcon /> Unpin Channel
                                  </>
                                )}
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </Fragment>
                    )
                  })}
              </SidebarGroupContent>
            </SidebarGroup>
          )}
          <SidebarGroup>
            <SidebarGroupLabel>Channels</SidebarGroupLabel>
            <SidebarGroupContent>
              {workspace.data?.channels
                .filter(
                  (channel) =>
                    channel.visibility !== "DIRECT" &&
                    channel.visibility !== "APP" &&
                    channel.parentChannelId == null
                )
                .sort(
                  (a, b) =>
                    Number(a.archived) - Number(b.archived) ||
                    a.name.localeCompare(b.name) ||
                    a.id.localeCompare(b.id)
                )
                .map((channel) => {
                  return (
                    <Fragment key={channel.id}>
                      <div className="group/channel-item relative">
                        <SidebarMenuButton
                          className="pr-8"
                          onClick={() =>
                            goTo(
                              `/client/${workspaceslug}/channel/${channel.id}`,
                              () => nav.toChannel(workspaceslug, channel.id)
                            )
                          }
                          isActive={
                            activePath ==
                            `/client/${workspaceslug}/channel/${channel.id}`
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
                          <span
                            className="min-w-0 flex-1 truncate"
                            title={channel.name}
                          >
                            {channel.name}
                          </span>
                          <UnreadBadge count={unread.data?.[channel.id]} />
                        </SidebarMenuButton>
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={`More options for ${channel.name}`}
                                className="absolute top-1 right-1 size-6 opacity-0 group-focus-within/channel-item:opacity-100 group-hover/channel-item:opacity-100"
                              >
                                <EllipsisIcon />
                              </Button>
                            }
                          />
                          <DropdownMenuContent className="w-auto">
                            {isDesktopApp && <DropdownMenuItem
                              onClick={() => openChannelWindow(channel.id)}
                            >
                              <AppWindowIcon /> Open in New Window
                            </DropdownMenuItem>}
                            <DropdownMenuItem
                              onClick={() => {
                                modifyPinned.mutate({
                                  channelId: channel.id,
                                  pinnedState: !membership.data?.channels.find(
                                    (ch) => ch.channelId == channel.id
                                  )?.pinned,
                                })
                              }}
                            >
                              {!membership.data?.channels.find(
                                (ch) => ch.channelId == channel.id
                              )?.pinned ? (
                                <>
                                  <PinIcon /> Pin Channel
                                </>
                              ) : (
                                <>
                                  <PinOffIcon /> Unpin Channel
                                </>
                              )}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                      <div className="ml-4 flex min-w-0 flex-col overflow-hidden border-l">
                        {workspace.data.channels
                          .filter(
                            (item) =>
                              item.parentChannelId == channel.id &&
                              !item.archived
                          )
                          .sort(
                            (a, b) =>
                              a.name.localeCompare(b.name) ||
                              a.id.localeCompare(b.id)
                          )
                          .map((channel2) => (
                            <div
                              key={channel2.id}
                              className="group/channel-item relative"
                            >
                              <SidebarMenuButton
                                className="ml-2 w-[calc(100%-0.5rem)] min-w-0 pr-8"
                                onClick={() =>
                                  goTo(
                                    `/client/${workspaceslug}/channel/${channel2.id}`,
                                    () =>
                                      nav.toChannel(workspaceslug, channel2.id)
                                  )
                                }
                                isActive={
                                  activePath ==
                                  `/client/${workspaceslug}/channel/${channel2.id}`
                                }
                              >
                                <ListEndIcon />
                                <span className="min-w-0 flex-1 truncate">
                                  {channel2.name}
                                </span>
                                <UnreadBadge
                                  count={unread.data?.[channel2.id]}
                                />
                              </SidebarMenuButton>
                              <DropdownMenu>
                                <DropdownMenuTrigger
                                  render={
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      aria-label={`More options for ${channel2.name}`}
                                      className="absolute top-1 right-1 size-6 opacity-0 group-focus-within/channel-item:opacity-100 group-hover/channel-item:opacity-100"
                                    >
                                      <EllipsisIcon />
                                    </Button>
                                  }
                                />
                                <DropdownMenuContent className="w-auto">
                                  {isDesktopApp && <DropdownMenuItem
                                    onClick={() =>
                                      openChannelWindow(channel2.id)
                                    }
                                  >
                                    <AppWindowIcon /> Open in New Window
                                  </DropdownMenuItem>}
                                  <DropdownMenuItem
                                    onClick={() => {
                                      modifyPinned.mutate({
                                        channelId: channel2.id,
                                        pinnedState:
                                          !membership.data?.channels.find(
                                            (ch) => ch.channelId == channel2.id
                                          )?.pinned,
                                      })
                                    }}
                                  >
                                    {!membership.data?.channels.find(
                                      (ch) => ch.channelId == channel2.id
                                    )?.pinned ? (
                                      <>
                                        <PinIcon /> Pin Channel
                                      </>
                                    ) : (
                                      <>
                                        <PinOffIcon /> Unpin Channel
                                      </>
                                    )}
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          ))}
                      </div>
                    </Fragment>
                  )
                })}
              {/* <SidebarMenuButton>
                            <HashIcon />
                            channel-1
                        </SidebarMenuButton>
                        <SidebarMenuButton>
                            <LockIcon />
                            private-channel
                        </SidebarMenuButton>
                        <SidebarMenuButton>
                            <HandshakeIcon />
                            shared-channel
                        </SidebarMenuButton> */}
            </SidebarGroupContent>
          </SidebarGroup>
          <SidebarGroup>
            <SidebarGroupLabel>Direct Messages</SidebarGroupLabel>
            <SidebarGroupContent>
              {workspace.data?.channels
                ?.filter((channel) => channel.visibility == "DIRECT")
                .sort(
                  (a, b) =>
                    (
                      a.members.find(
                        (item) => item.userId !== membership.data?.id
                      )?.membership.name ?? ""
                    ).localeCompare(
                      b.members.find(
                        (item) => item.userId !== membership.data?.id
                      )?.membership.name ?? ""
                    ) || a.id.localeCompare(b.id)
                )
                .map((channel) => {
                  return (
                    <div key={channel.id} className="group/channel-item relative">
                      <SidebarMenuButton
                        className="pr-8"
                        onClick={() =>
                          goTo(
                            `/client/${workspaceslug}/channel/${channel.id}`,
                            () => nav.toChannel(workspaceslug, channel.id)
                          )
                        }
                        isActive={
                          activePath ==
                          `/client/${workspaceslug}/channel/${channel.id}`
                        }
                      >
                        <UserIcon />
                        <span className="min-w-0 flex-1 truncate">
                          {
                            channel.members.filter(
                              (item) => item.userId !== membership.data?.id
                            )[0]?.membership.name
                          }
                        </span>
                        <UnreadBadge count={unread.data?.[channel.id]} />
                      </SidebarMenuButton>
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`More options for ${channel.members.filter((item) => item.userId !== membership.data?.id)[0]?.membership.name ?? "direct message"}`}
                              className="absolute top-1 right-1 size-6 opacity-0 group-focus-within/channel-item:opacity-100 group-hover/channel-item:opacity-100"
                            >
                              <EllipsisIcon />
                            </Button>
                          }
                        />
                        <DropdownMenuContent className="w-auto">
                          {isDesktopApp && (
                            <DropdownMenuItem
                              onClick={() => openChannelWindow(channel.id)}
                            >
                              <AppWindowIcon /> Open in New Window
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  )
                })}
            </SidebarGroupContent>
          </SidebarGroup>
          <SidebarGroup>
            <SidebarGroupLabel>Apps</SidebarGroupLabel>
            <SidebarGroupContent>
              {workspace.data?.channels
                ?.filter((channel) => channel.visibility == "APP")
                .sort(
                  (a, b) =>
                    (
                      a.members.find(
                        (item) => item.userId !== membership.data?.id
                      )?.membership.name ?? ""
                    ).localeCompare(
                      b.members.find(
                        (item) => item.userId !== membership.data?.id
                      )?.membership.name ?? ""
                    ) || a.id.localeCompare(b.id)
                )
                .map((channel) => {
                  const appConfig = (
                    channel.members.filter(
                      (item) => item.userId !== membership.data?.id
                    )[0]?.membership as
                      | { app?: { configOptions?: unknown } }
                      | undefined
                  )?.app?.configOptions as
                    | { appHome?: { enabled?: boolean } }
                    | undefined
                  const appHomeEnabled = appConfig?.appHome?.enabled
                  const appPath = appHomeEnabled
                    ? `/client/${workspaceslug}/channel/${channel.id}/home`
                    : `/client/${workspaceslug}/channel/${channel.id}`
                  return (
                    <div key={channel.id} className="group/channel-item relative">
                      <SidebarMenuButton
                        className="pr-8"
                        onClick={() => goTo(appPath, () => router.push(appPath))}
                        isActive={activePath.startsWith(
                          `/client/${workspaceslug}/channel/${channel.id}`
                        )}
                      >
                        <LayoutGridIcon />
                        <span className="min-w-0 flex-1 truncate">
                          {
                            channel.members.filter(
                              (item) => item.userId !== membership.data?.id
                            )[0]?.membership.name
                          }
                        </span>
                        <UnreadBadge count={unread.data?.[channel.id]} />
                      </SidebarMenuButton>
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="More options for app direct message"
                              className="absolute top-1 right-1 size-6 opacity-0 group-focus-within/channel-item:opacity-100 group-hover/channel-item:opacity-100"
                            >
                              <EllipsisIcon />
                            </Button>
                          }
                        />
                        <DropdownMenuContent className="w-auto">
                          {isDesktopApp && (
                            <DropdownMenuItem
                              onClick={() => openChannelWindow(channel.id)}
                            >
                              <AppWindowIcon /> Open in New Window
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  )
                })}
            </SidebarGroupContent>
          </SidebarGroup>
          {/* <SidebarGroup>
                    <SidebarGroupLabel>
                        Apps
                    </SidebarGroupLabel>
                    <SidebarGroupContent>
                        <SidebarMenuButton>
                            <LayoutGridIcon />
                            Regular App
                        </SidebarMenuButton>
                        <SidebarMenuButton>
                            <SparklesIcon />
                            AI Agent
                        </SidebarMenuButton>
                    </SidebarGroupContent>
                </SidebarGroup> */}
        </SidebarContent>
        {connectionState == ConnectionState.Connected && (
          <SidebarFooter className="border-t">
            <MeetingCard nav={nav} workspaceslug={workspaceslug} />
          </SidebarFooter>
        )}
        {!membership.data?.user?.hideAds && (
          <SidebarFooter className="border-t">
            <AdBanner />
          </SidebarFooter>
        )}
      </Sidebar>
    </>
  )
}

export default function WorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ workspaceslug: string }>
}) {
  const { workspaceslug } = use(params)
  const workspace = useWorkspace(workspaceslug)
  const membership = useMembership(workspace.data?.id)
  useApplyWorkspaceTheme(workspaceslug)
  const isMobile = useIsMobile()
  const standaloneRequested = useSearchParams().get("standalone") === "1"
  const pathname = usePathname()
  const [standaloneSticky, setStandaloneSticky] = useState(false)
  const isChannelPath = /^\/client\/[^/]+\/channel\/[^/]+(?:\/|$)/.test(
    pathname
  )
  const isDocumentPath = /^\/client\/[^/]+\/document\/[^/]+$/.test(pathname)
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
  const standaloneDocument = isDocumentPath && standaloneRequested
  const { openMobile, setOpenMobile } = useSidebar()
  return (
    <div className="flex min-h-0 flex-1 flex-row">
      {!standaloneChannel && !standaloneDocument && !isMobile ? (
        <WorkspaceSidebar params={params} />
      ) : !standaloneChannel && !standaloneDocument ? (
        <Drawer
          open={openMobile}
          onOpenChange={setOpenMobile}
          swipeDirection="left"
        >
          <DrawerContent className="h-full w-auto rounded-none! p-0">
            <div className="flex h-full w-full flex-row">
              <WorkspaceSwitcherSidebar />
              <WorkspaceSidebar params={params} />
            </div>
          </DrawerContent>
        </Drawer>
      ) : null}
      {!(workspace.isError || membership.isError) &&
        (standaloneChannel ? (
          <div className="min-w-0 flex-1">{children}</div>
        ) : (
          children
        ))}
    </div>
  )
}

function MeetingCard({
  workspaceslug,
  nav,
}: {
  workspaceslug: string
  nav: ReturnType<typeof useReadyNavigation>
}) {
  const workspace = trpc.workspace.get.useQuery({ slug: workspaceslug })
  const holdMusicPlayerRef = useRef(
    new Audio("/client/assets/audio/holdmusic.mp3")
  )
  holdMusicPlayerRef.current.loop = true
  const lkroom = useRoomContext()
  const participents = useParticipants()
  const micToggle = useTrackToggle({
    source: Track.Source.Microphone,
  })
  const cameraToggle = useTrackToggle({
    source: Track.Source.Camera,
  })
  useEffect(() => {
    if (participents.length == 1) {
      holdMusicPlayerRef.current.play()
    } else {
      holdMusicPlayerRef.current.pause()
    }
  }, [participents])
  useEffect(() => {
    const player = holdMusicPlayerRef.current
    return () => {
      player.pause()
      player.currentTime = 0
    }
  }, [])
  return (
    <div className="flex flex-row items-center gap-1 rounded-lg border bg-white p-2">
      {/* <div className="ml-1">#{workspace.data?.channels.find(item => item.id == lkroom.name.replaceAll("clatter_meeting_channel_", ""))?.name}</div> */}
      <Button
        onClick={() => {
          const channelId = workspace.data?.channels.find(
            (item) =>
              item.id == lkroom.name.replaceAll("clatter_meeting_channel_", "")
          )?.id
          if (channelId) nav.toChannel(workspaceslug, channelId)
        }}
        variant="link"
        className="ml-1 p-0 text-foreground"
      >
        <HashIcon />
        {
          workspace.data?.channels.find(
            (item) =>
              item.id == lkroom.name.replaceAll("clatter_meeting_channel_", "")
          )?.name
        }
      </Button>
      <div className="flex-1" />
      <Button
        variant={micToggle.enabled ? "default" : "ghost"}
        size="icon-sm"
        onClick={() => micToggle.toggle()}
      >
        {micToggle.enabled ? <MicIcon /> : <MicOffIcon />}
      </Button>
      <Button
        variant={cameraToggle.enabled ? "default" : "ghost"}
        size="icon-sm"
        onClick={() => cameraToggle.toggle()}
      >
        {cameraToggle.enabled ? <CameraIcon /> : <CameraOffIcon />}
      </Button>
      <Button
        variant="destructive"
        size="icon-sm"
        onClick={() => lkroom.disconnect()}
      >
        <PhoneOffIcon />
      </Button>
    </div>
  )
}
