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
} from "@workspace/ui/components/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { Field, FieldTitle } from "@workspace/ui/components/field"
import { Input } from "@workspace/ui/components/input"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenuButton,
} from "@workspace/ui/components/sidebar"
import {
  BookIcon,
  BotIcon,
  InfoIcon,
  PlusIcon,
  Share2Icon,
  SettingsIcon,
  WebhookIcon,
} from "lucide-react"
import { Usable, use, useState } from "react"
import { useParams, usePathname, useRouter } from "next/navigation"
import Link from "next/link"

export default function DeveloperLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Usable<{ workspaceslug: string }>
}) {
  const { workspaceslug } = use(params)
  return (
    <DeveloperWorkspaceLayout workspaceslug={workspaceslug}>
      {children}
    </DeveloperWorkspaceLayout>
  )
}

function DeveloperWorkspaceLayout({
  children,
  workspaceslug,
}: {
  children: React.ReactNode
  workspaceslug: string
}) {
  const workspace = trpc.workspace.get.useQuery({ slug: workspaceslug })
  const router = useRouter()
  const pathname = usePathname()
  const { appId } = useParams<{ appId?: string }>()
  const selectedApp = workspace.data?.createdApps.find(
    (app) => app.id === appId
  )
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const selectApp = (id: string) => {
    router.push(`/developer/${workspaceslug}/${id}`)
  }
  return (
    <div className="flex h-full min-h-0 w-full flex-1 flex-row">
      <Sidebar collapsible="none" className="h-full border-r-1">
        <SidebarHeader>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button variant={"outline"} className="justify-start">
                  <BotIcon />
                  {selectedApp?.name ?? "Select App"}
                </Button>
              }
            />
            <DropdownMenuContent>
              <DropdownMenuRadioGroup
                value={selectedApp?.id ?? ""}
                onValueChange={selectApp}
              >
                {workspace.data?.createdApps.map((app) => {
                  return (
                    <DropdownMenuRadioItem key={app.id} value={app.id}>
                      <BotIcon />
                      {app.name}
                    </DropdownMenuRadioItem>
                  )
                })}
              </DropdownMenuRadioGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setCreateDialogOpen(true)}>
                <PlusIcon /> Create App
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Build</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenuButton
                isActive={pathname === `/developer/${workspaceslug}/${appId}`}
                disabled={!selectedApp}
                render={
                  <Link
                    href={
                      selectedApp
                        ? `/developer/${workspaceslug}/${selectedApp.id}`
                        : "#"
                    }
                  />
                }
              >
                <InfoIcon />
                App Info
              </SidebarMenuButton>
              <SidebarMenuButton
                isActive={
                  pathname === `/developer/${workspaceslug}/${appId}/webhooks`
                }
                disabled={!selectedApp}
                render={
                  <Link
                    href={
                      selectedApp
                        ? `/developer/${workspaceslug}/${selectedApp.id}/webhooks`
                        : "#"
                    }
                  />
                }
              >
                <WebhookIcon />
                Webhooks
              </SidebarMenuButton>
              <SidebarMenuButton
                isActive={
                  pathname === `/developer/${workspaceslug}/${appId}/settings`
                }
                disabled={!selectedApp}
                render={
                  <Link
                    href={
                      selectedApp
                        ? `/developer/${workspaceslug}/${selectedApp.id}/settings`
                        : "#"
                    }
                  />
                }
              >
                <SettingsIcon />
                Settings
              </SidebarMenuButton>
            </SidebarGroupContent>
          </SidebarGroup>
          <SidebarGroup>
            <SidebarGroupLabel>Distribute</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenuButton
                isActive={
                  pathname === `/developer/${workspaceslug}/${appId}/distribute`
                }
                disabled={!selectedApp}
                render={
                  <Link
                    href={
                      selectedApp
                        ? `/developer/${workspaceslug}/${selectedApp.id}/distribute`
                        : "#"
                    }
                  />
                }
              >
                <Share2Icon />
                Distribute
              </SidebarMenuButton>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter>
          <SidebarMenuButton
            disabled={!selectedApp}
            onClick={() => {
              window.open("/docs", "_blank")
            }}
          >
            <BookIcon />
            Developer Docs
          </SidebarMenuButton>
        </SidebarFooter>
      </Sidebar>
      <CreateAppDialog
        workspaceslug={workspaceslug}
        open={createDialogOpen}
        setOpen={setCreateDialogOpen}
        onCreated={selectApp}
      />
      {children}
    </div>
  )
}

export function CreateAppDialog({
  workspaceslug,
  open,
  setOpen,
  onCreated,
}: {
  workspaceslug: string
  open: boolean
  setOpen: (open: boolean) => void
  onCreated: (id: string) => void
}) {
  const [name, setName] = useState("")
  const workspace = trpc.workspace.get.useQuery({ slug: workspaceslug })
  const createApp = trpc.developer.app.create.useMutation({
    onSuccess: async (app) => {
      await workspace.refetch()
      setName("")
      setOpen(false)
      onCreated(app.id)
    },
  })
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create App</DialogTitle>
          <DialogDescription>Create a new App</DialogDescription>
        </DialogHeader>
        <Field>
          <FieldTitle>App Name</FieldTitle>
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={100}
          />
        </Field>
        <DialogFooter>
          <Button
            disabled={!name.trim() || createApp.isPending}
            onClick={() =>
              createApp.mutate({
                workspaceSlug: workspaceslug,
                name: name.trim(),
              })
            }
          >
            <PlusIcon />
            Create
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
