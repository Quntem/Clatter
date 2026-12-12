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
  HandshakeIcon,
  HashIcon,
  LockIcon,
  MoreVerticalIcon,
  PlusIcon,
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
          <div className="pt-2 pb-2 text-lg">Your channels</div>
          <ItemGroup className="gap-0 overflow-hidden rounded-xl! border">
            {workspace.data?.channels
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
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <Button size="icon" variant={"ghost"}>
                                <MoreVerticalIcon />
                              </Button>
                            }
                          />
                          <DropdownMenuContent className="w-auto"></DropdownMenuContent>
                        </DropdownMenu>
                      </ItemActions>
                    </Item>
                  </div>
                )
              })}
          </ItemGroup>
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
                          <div className="h-8" />
                          {/* <DropdownMenu>
                                        <DropdownMenuTrigger render={<Button size="icon" variant={"ghost"}>
                                            <MoreVerticalIcon />
                                        </Button>} />
                                        <DropdownMenuContent className="w-auto">
                                            
                                        </DropdownMenuContent>
                                    </DropdownMenu> */}
                        </ItemActions>
                      </Item>
                    </div>
                  )
                })}
            </ItemGroup>
          </div>
        )}
      </div>
    </div>
  )
}
