"use client"
import { CreateChannelDialog } from "@/createChannelDialog"
import { trpc } from "@/lib/trpc"
import { Button } from "@workspace/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog"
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
  ArchiveIcon,
  ExternalLinkIcon,
  HandshakeIcon,
  HashIcon,
  LockIcon,
  MoreVerticalIcon,
  PlusIcon,
  XIcon,
} from "lucide-react"
import { use, useState } from "react"
import { useMembership, useReadyNavigation, useWorkspace } from "@/lib/queries"
import { usePageTitle } from "@/lib/pageTitle"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"

export default function ({
  params,
}: {
  params: Promise<{ workspaceslug: string }>
}) {
  const { workspaceslug } = use(params)
  const workspace = useWorkspace(workspaceslug)
  usePageTitle("Channels", workspace.data?.name)
  const [createChannelDialogOpen, setCreateChannelDialogOpen] = useState(false)
  const [archiveTarget, setArchiveTarget] = useState<{
    id: string
    name: string
    archived: boolean
  } | null>(null)
  const archiveChannel = trpc.channel.setArchived.useMutation({
    onSuccess: async () => {
      setArchiveTarget(null)
      await workspace.refetch()
    },
  })
  const membership = useMembership(workspace.data?.id)
  const nav = useReadyNavigation()
  const isMobile = useIsMobile()
  const createWorkspace = trpc.channel.createOrGetDirectMessage.useMutation()
  const deactivate = trpc.workspace.modifyUserActivation.useMutation({
    onSuccess: () => {
      workspace.refetch()
    },
  })
  return (
    <div className="flex h-full w-full flex-col">
      <div className="flex h-12.5 w-full flex-row items-center border-b px-2">
        <Button variant={"ghost"}>
          <HashIcon />
          Channels
        </Button>
        {/* <p className="text-sm text-muted-foreground ml-2">Channel Description</p> */}
        <div className="flex-1" />
        {/* <Button variant={"ghost"} size="icon">
                <SearchIcon />
            </Button>
            <Button variant={"ghost"} size="icon">
                <MoreVerticalIcon />
            </Button> */}
        {membership.data?.role != "MEMBER" && (
          <Button
            variant={"ghost"}
            size="icon"
            onClick={() => {
              setCreateChannelDialogOpen(true)
            }}
          >
            <PlusIcon />
          </Button>
        )}
        <CreateChannelDialog
          open={createChannelDialogOpen}
          setOpen={setCreateChannelDialogOpen}
          workspace={workspace}
        />
      </div>
      <div className="flex flex-1 flex-col gap-4 p-4">
        <div className={"mx-auto w-full " + (!isMobile && "max-w-[70%]")}>
          {([false, true] as const).map((archived) => {
            const channels =
              workspace.data?.channels.filter(
                (item) =>
                  item.visibility !== "DIRECT" &&
                  item.visibility !== "APP" &&
                  item.archived === archived
              ) ?? []
            if (channels.length === 0) return null
            return (
              <section key={String(archived)}>
                <div className={"pb-2 text-lg " + (archived ? "pt-6" : "pt-2")}>
                  {archived ? "Archived channels" : "Your channels"}
                </div>
                <ItemGroup className="gap-0 overflow-hidden rounded-xl! border">
                  {channels.map((item, index) => (
                    <div key={item.id}>
                      {index !== 0 && <Separator />}
                      <Item
                        className="flex rounded-none py-1 hover:bg-foreground/5"
                        onClick={() => nav.toChannel(workspaceslug, item.id)}
                      >
                        <ItemMedia variant={"icon"} className="pt-1.5">
                          {item.workspaceId !== workspace.data?.id ||
                          item.archived ? (
                            <ArchiveIcon />
                          ) : item.externalConnections.length > 0 ? (
                            <HandshakeIcon />
                          ) : item.visibility == "PUBLIC" ? (
                            <HashIcon />
                          ) : (
                            <LockIcon />
                          )}
                        </ItemMedia>
                        <ItemContent className="flex flex-row">
                          <ItemTitle>{item.name}</ItemTitle>
                          <ItemDescription>
                            {item.members.length} Member
                            {item.members.length == 1 ? "" : "s"}
                          </ItemDescription>
                        </ItemContent>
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
                              {(membership.data?.role !== "MEMBER" ||
                                item.members.some(
                                  (member) =>
                                    member.userId === membership.data?.id &&
                                    member.role === "ADMIN"
                                )) && (
                                <DropdownMenuItem
                                  onClick={() =>
                                    setArchiveTarget({
                                      id: item.id,
                                      name: item.name,
                                      archived: item.archived,
                                    })
                                  }
                                >
                                  <ArchiveIcon />
                                  {item.archived
                                    ? "Unarchive Channel"
                                    : "Archive Channel"}
                                </DropdownMenuItem>
                              )}
                              {!isMobile && (
                                <DropdownMenuItem
                                  onClick={() =>
                                    window.open(
                                      `/client/${workspaceslug}/channel/${item.id}`,
                                      "_blank",
                                      "noopener,noreferrer"
                                    )
                                  }
                                >
                                  <ExternalLinkIcon />
                                  Open in new tab
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </ItemActions>
                      </Item>
                    </div>
                  ))}
                </ItemGroup>
              </section>
            )
          })}
        </div>
        {workspace.data?.availableChannels
          .filter(
            (item) =>
              item.members.filter(
                (el) => el.membership.id == membership.data?.id
              ).length == 0
          )
          .filter(
            (item) => item.visibility !== "DIRECT" && item.visibility !== "APP"
          ).length !== 0 && (
          <div className={"mx-auto w-full max-w-[70%]"}>
            <div className="pt-2 pb-2 text-lg">Available channels</div>
            <ItemGroup className="gap-0 overflow-hidden rounded-xl! border">
              {workspace.data?.availableChannels
                .filter(
                  (item) =>
                    item.members.filter(
                      (el) => el.membership.id == membership.data?.id
                    ).length == 0
                )
                .filter(
                  (item) =>
                    item.visibility !== "DIRECT" && item.visibility !== "APP"
                )
                .map((item, index) => {
                  return (
                    <div key={index}>
                      {index !== 0 && <Separator />}
                      <Item
                        className="flex rounded-none py-1 hover:bg-foreground/5"
                        onClick={() => nav.toChannel(workspaceslug, item.id)}
                      >
                        <ItemMedia variant={"icon"} className="pt-1.5">
                          {item.workspaceId !== workspace.data?.id ||
                          item.externalConnections.length > 0 ? (
                            <HandshakeIcon />
                          ) : item.visibility == "PUBLIC" ? (
                            <HashIcon />
                          ) : (
                            <LockIcon />
                          )}
                        </ItemMedia>
                        <ItemContent className="flex flex-row">
                          <ItemTitle>{item.name}</ItemTitle>
                          <ItemDescription>
                            {item.members.length} Member
                            {item.members.length == 1 ? "" : "s"}
                          </ItemDescription>
                        </ItemContent>
                        <ItemActions onClick={(ev) => ev.stopPropagation()}>
                          {!isMobile && (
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
                                  onClick={() =>
                                    window.open(
                                      `/client/${workspaceslug}/channel/${item.id}`,
                                      "_blank",
                                      "noopener,noreferrer"
                                    )
                                  }
                                >
                                  <ExternalLinkIcon />
                                  Open in new tab
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </ItemActions>
                      </Item>
                    </div>
                  )
                })}
            </ItemGroup>
          </div>
        )}
      </div>
      <Dialog
        open={archiveTarget !== null}
        onOpenChange={(open) => {
          if (!open) setArchiveTarget(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {archiveTarget?.archived ? "Unarchive" : "Archive"} #
              {archiveTarget?.name}
            </DialogTitle>
            <DialogDescription>
              {archiveTarget?.archived
                ? "This channel will be restored to the active channel list"
                : "You can restore this channel at any time"}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setArchiveTarget(null)}>
              <XIcon /> Cancel
            </Button>
            <Button
              onClick={() => {
                if (!archiveTarget) return
                archiveChannel.mutate({
                  channelId: archiveTarget.id,
                  archived: !archiveTarget.archived,
                })
              }}
            >
              <ArchiveIcon />{" "}
              {archiveTarget?.archived ? "Unarchive" : "Archive"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
