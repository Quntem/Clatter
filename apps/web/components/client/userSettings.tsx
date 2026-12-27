import { trpc } from "@/lib/trpc"
import { useWorkspaceTheme, setWorkspaceTheme, WorkspaceTheme } from "@/lib/workspaceTheme"
import type { RouterOutputs } from "@workspace/backend/router"
import { LIMITS } from "@workspace/backend/limits"
import { Button } from "@workspace/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@workspace/ui/components/dialog"
import { Field, FieldTitle } from "@workspace/ui/components/field"
import { Input } from "@workspace/ui/components/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@workspace/ui/components/select"
import { Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenuButton } from "@workspace/ui/components/sidebar"
import { PaintbrushIcon, PlusIcon, SaveIcon, UserIcon, XIcon } from "lucide-react"
import { useTheme } from "next-themes"
import { useEffect, useRef, useState } from "react"

export function UserSettingsDialog({
  open,
  setOpen,
  workspace,
}: {
  open: boolean
  setOpen: (data: any) => void
  workspace: { data: RouterOutputs["workspace"]["get"]; refetch: () => Promise<unknown> }
}) {
  const [selectedPage, setSelectedPage] = useState("personalization")
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="p-0 flex flex-row max-w-[75dvw] max-h-[75dvh] min-w-[75dvw] min-h-[75dvh] overflow-hidden">
        <Sidebar collapsible="none" className="h-[75dvh] bg-sidebar w-[250px] border-r-1">
          <SidebarHeader>
            <SidebarMenuButton onClick={() => setOpen(false)}>
              <XIcon /> Back to Clatter
            </SidebarMenuButton>
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup className="pt-0">
              <SidebarGroupLabel>
                Client
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenuButton isActive={selectedPage == "personalization"} onClick={() => setSelectedPage("personalization")}>
                  <PaintbrushIcon /> Personalization
                </SidebarMenuButton>
              </SidebarGroupContent>
            </SidebarGroup>
            <SidebarGroup>
              <SidebarGroupLabel>
                Workspace ({workspace.data?.name})
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenuButton isActive={selectedPage == "profile"} onClick={() => setSelectedPage("profile")}>
                  <UserIcon /> Profile
                </SidebarMenuButton>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
        </Sidebar>
        <div className="flex-1 flex flex-col py-4">
          {selectedPage == "personalization" && <PersonalizationPage workspace={workspace} />}
          {selectedPage == "profile" && <ProfilePage workspace={workspace} />}
        </div>
      </DialogContent>
    </Dialog>
  )
}

function PersonalizationPage({workspace}: {workspace: { data: RouterOutputs["workspace"]["get"]; refetch: () => Promise<unknown> }}) {
  const workspaceTheme = useWorkspaceTheme(workspace?.data?.slug)
  const theme = useTheme()
  return <>
    <DialogHeader>
      <DialogTitle>
        Personalization
      </DialogTitle>
      <DialogDescription>
        Make Clatter look how you want
      </DialogDescription>
    </DialogHeader>
    <div className="flex-1 flex flex-col gap-4 pr-4 py-4">
      <Field>
        <FieldTitle>
          Theme
        </FieldTitle>
        <Select
          value={theme.theme}
          onValueChange={(value) => {
            if (value) theme.setTheme(value)
          }}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="light">
                Light
              </SelectItem>
              <SelectItem value="dark">
                Dark
              </SelectItem>
              <SelectItem value="system">
                System
              </SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
      <Field>
        <FieldTitle>
          Palette
        </FieldTitle>
        <Select
          value={workspaceTheme}
          onValueChange={(value) => {
            setWorkspaceTheme(
              workspace?.data?.slug,
              value as WorkspaceTheme
            )
            window.location.reload()
          }}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="default">
                Default
              </SelectItem>
              <SelectItem value="blue">
                Blue
              </SelectItem>
              <SelectItem value="blossom">
                Blossom
              </SelectItem>
              <SelectItem value="quntem">
                Quntem
              </SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
    </div>
    {/* <DialogFooter className="rounded-none! pr-8">
      <Button>
        <SaveIcon /> Save
      </Button>
    </DialogFooter> */}
  </>
}

function ProfilePage({workspace}: {workspace: { data: RouterOutputs["workspace"]["get"]; refetch: () => Promise<unknown> }}) {
  const membership = trpc.workspace.getMembership.useQuery({
    workspaceId: workspace?.data?.id,
  })
  const updateMembership = trpc.workspace.updateMembership.useMutation({
    onSuccess: () => {
      membership.refetch()
      workspace.refetch()
    },
  })
  const [name, setName] = useState<string | null>(null)
  const [picture, setPicture] = useState<string | null>(null)
  const pictureInput = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (membership.data && name == null && picture == null) {
      setName(membership.data.name)
      setPicture(membership.data.profilePicture || "")
    }
  }, [membership])
  return <>
    <DialogHeader>
      <DialogTitle>User Settings</DialogTitle>
      <DialogDescription>Choose how you appear in the current workspace ({workspace.data?.name})</DialogDescription>
    </DialogHeader>
    <div className="flex-1 flex flex-col gap-4 pr-4 py-4">
      <Field>
        <FieldTitle>Name</FieldTitle>
        <Input
          placeholder="Name"
          value={name ?? ""}
          onChange={(ev) => setName(ev.target.value)}
          maxLength={LIMITS.displayName}
        />
      </Field>
      <Field>
        <FieldTitle>Picture</FieldTitle>
        <div className="flex items-center gap-3">
          {picture ? (
            <img
              src={picture}
              alt="Profile picture preview"
              className="size-12 rounded-full object-cover"
            />
          ) : null}
          <Input
            ref={pictureInput}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (!file) return
              const reader = new FileReader()
              reader.onload = () => {
                if (typeof reader.result === "string") setPicture(reader.result)
              }
              reader.readAsDataURL(file)
              event.target.value = ""
            }}
          />
          <Button type="button" variant="outline" onClick={() => pictureInput.current?.click()}>
            <PlusIcon />
            {picture ? "Change picture" : "Upload picture"}
          </Button>
          {picture ? (
            <Button type="button" variant="outline" onClick={() => setPicture("")}>
              <XIcon />
              Remove
            </Button>
          ) : null}
        </div>
      </Field>
    </div>
    <DialogFooter className="rounded-none! pr-8">
      <Button
        onClick={() => {
          if (workspace.data)
            updateMembership.mutate({
              workspaceId: workspace.data.id,
              profilePicture: picture ?? undefined,
              name: name ?? undefined,
            })
        }}
      >
        <SaveIcon />
        Save
      </Button>
    </DialogFooter>
  </>
}
