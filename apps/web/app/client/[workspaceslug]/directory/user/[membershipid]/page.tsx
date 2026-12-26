"use client"
import { CreateChannelDialog } from "@/createChannelDialog"
import { trpc } from "@/lib/trpc"
import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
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
  InfoIcon,
  LockIcon,
  MailIcon,
  MessageSquareIcon,
  MoreVerticalIcon,
  PlusIcon,
  UserIcon,
} from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@workspace/ui/components/alert"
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
  params: Promise<{ workspaceslug: string; membershipid: string }>
}) {
  const { workspaceslug, membershipid } = use(params)
  const workspace = useWorkspace(workspaceslug)
  usePageTitle("Profile", workspace.data?.name)
  const [createDocumentDialogOpen, setCreateDocumentDialogOpen] =
    useState(false)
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
  const membership = trpc.workspace.getOtherMembership.useQuery(
    workspace.data?.id
      ? { workspaceId: workspace.data.id, membershipId: membershipid }
      : skipToken
  )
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
              {membership.data?.profilePicture ? (
                <img src={membership.data.profilePicture} />
              ) : (
                <UserIcon />
              )}
            </div>
            <div>
              <div className="text-2xl font-medium">
                {membership.data?.name}
              </div>
              <div className="text-md">{membership.data?.email}</div>
            </div>
          </div>
          <div className="mt-6 flex flex-row gap-2">
            <Button
              variant={"outline"}
              onClick={() => {
                const workspaceId = workspace.data?.id
                const userId = membership.data?.userId
                if (!workspaceId || !userId) return
                createOrGetDirectMessage
                  .mutateAsync({ workspaceId, userId })
                  .then((res) => nav.toChannel(workspaceslug, res.id))
              }}
            >
              <MessageSquareIcon />
              Direct Message
            </Button>
            <Button
              variant={"outline"}
              onClick={() => {
                window.open("mailto:" + membership.data?.email)
              }}
            >
              <MailIcon />
              Send Email
            </Button>
          </div>
        </div>
        <div className="flex h-full w-full flex-row gap-6 p-6">
          <div className="h-full w-full flex-1">
            {membership.data?.statusMessage !== null && <Alert className="mb-6">
              <InfoIcon />
              <AlertTitle>
                Status Message
              </AlertTitle>
              <AlertDescription>{membership.data?.statusMessage}</AlertDescription>
            </Alert>}
            <h2 className="mb-3 text-lg font-medium">User information</h2>
            <ItemGroup className="gap-0 overflow-hidden rounded-xl border">
              <Item>
                <ItemMedia variant={"icon"}>
                  <UserIcon />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>Name</ItemTitle>
                  <ItemDescription>
                    {membership.data?.name || "Not provided"}
                  </ItemDescription>
                </ItemContent>
              </Item>
              <Separator />
              <Item>
                <ItemMedia variant={"icon"}>
                  <MailIcon />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>Email</ItemTitle>
                  <ItemDescription>
                    {membership.data?.email || "Not provided"}
                  </ItemDescription>
                </ItemContent>
              </Item>
              <Separator />
              <Item>
                <ItemMedia variant={"icon"}>
                  <HandshakeIcon />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>Workspace role</ItemTitle>
                  <ItemDescription>
                    {membership.data?.role || "—"}
                  </ItemDescription>
                </ItemContent>
              </Item>
              <Separator />
              <Item>
                <ItemMedia variant={"icon"}>
                  <MessageSquareIcon />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>Status</ItemTitle>
                  <ItemDescription>
                    {membership.data?.presence || "No status set"}
                  </ItemDescription>
                </ItemContent>
              </Item>
            </ItemGroup>
          </div>
          <SidebarGroup className="w-[300px] p-0">
            <SidebarGroupLabel>Channels in common</SidebarGroupLabel>
            <SidebarGroupContent>
              {membership.data?.channels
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
                })}
            </SidebarGroupContent>
          </SidebarGroup>
        </div>
      </div>
    </div>
  )
}
