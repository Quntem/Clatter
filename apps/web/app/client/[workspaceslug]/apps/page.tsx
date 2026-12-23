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
  CodeIcon,
  ExternalLinkIcon,
  LayoutGridIcon,
  MessageSquareIcon,
  MoreVerticalIcon,
  UserIcon,
  UserPlusIcon,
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
    const all = workspace.data?.memberships ?? []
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
  const isMobile = useIsMobile()
  const membership = useMembership(workspace.data?.id)
  const createWorkspace = trpc.channel.createOrGetDirectMessage.useMutation()
  const deactivate = trpc.workspace.modifyUserActivation.useMutation({
    onSuccess: () => {
      workspace.refetch()
    },
  })
  const router = useRouter()
  return (
    <div className="flex h-full w-full flex-col">
      <div className="flex h-12.5 w-full flex-row items-center border-b px-2">
        <Button variant={"ghost"}>
          <LayoutGridIcon />
          Apps
        </Button>
        <div className="flex-1" />
      </div>
      <div className="flex-1 p-4">
        <div className={isMobile ? "mx-auto" : "mx-auto max-w-[70%]"}>
          <div className="text-xl">Apps</div>
          <div
            className={`mt-4 mb-4 grid ${isMobile ? "grid-cols-1" : "grid-cols-4"} gap-4`}
          >
            {workspace.data?.memberships
              .filter((item) => item.appId !== null)
              .map((item) => {
                return (
                  <Item
                    className="rounded-xl border-border hover:bg-foreground/5"
                    onClick={() => {
                      if (!workspace.data || (!item.userId && !item.appId))
                        return
                      createWorkspace
                        .mutateAsync({
                          workspaceId: workspace.data.id,
                          ...(item.appId
                            ? { appId: item.appId }
                            : { userId: item.userId! }),
                        })
                        .then((res) => nav.toChannel(workspaceslug, res.id))
                    }}
                  >
                    <ItemMedia variant={"icon"}>
                      <LayoutGridIcon />
                    </ItemMedia>
                    <ItemContent className="items-start flex min-w-0 flex-col h-full">
                      <ItemTitle>{item.name}</ItemTitle>
                      <ItemDescription className="max-w-full truncate whitespace-nowrap">
                        {item.app?.description}
                      </ItemDescription>
                    </ItemContent>
                  </Item>
                )
              })}
          </div>
          {membership.data?.role !== "MEMBER" && (
            <Item className="rounded-xl border-border">
              <ItemMedia variant={"icon"}>
                <CodeIcon />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>Develop Apps</ItemTitle>
                <ItemDescription>
                  Go to the developer portal to start building apps
                </ItemDescription>
              </ItemContent>
              <ItemActions>
                <Button
                  variant={"link"}
                  onClick={() =>
                    window.open("/developer/" + workspaceslug, "_blank")
                  }
                >
                  Developer Portal
                  <ExternalLinkIcon />
                </Button>
              </ItemActions>
            </Item>
          )}
        </div>
      </div>
    </div>
  )
}
