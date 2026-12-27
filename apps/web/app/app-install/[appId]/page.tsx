"use client"

import { AuthProvider } from "@/lib/auth"
import { trpc } from "@/lib/trpc"
import { Button } from "@workspace/ui/components/button"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyMedia,
  EmptyTitle,
} from "@workspace/ui/components/empty"
import { Link2Icon, ShieldX } from "lucide-react"
import { useRouter } from "next/navigation"
import { use, useEffect, useState } from "react"

export default function AppInstallPage({
  params,
}: {
  params: Promise<{ appId: string }>
}) {
  const { appId } = use(params)
  return (
    <AuthProvider>
      <AppInstallInner appId={appId} />
    </AuthProvider>
  )
}

function AppInstallInner({ appId }: { appId: string }) {
  const router = useRouter()
  const info = trpc.developer.app.getInstallLinkInfo.useQuery({ appId })
  const [workspaceSlug, setWorkspaceSlug] = useState("")
  useEffect(() => {
    if (!workspaceSlug && info.data?.workspaces[0]) {
      setWorkspaceSlug(info.data.workspaces[0].slug)
    }
  }, [info.data, workspaceSlug])
  const install = trpc.developer.app.installViaLink.useMutation({
    onSuccess: ({ slug }) => router.replace(`/client/${slug}`),
  })
  const error = info.error ?? install.error

  return (
    <div className="flex h-dvh w-full items-center justify-center bg-background">
      <title>Install app - Clatter</title>
      <Empty>
        <EmptyMedia variant="icon">
          {info.isError ? <ShieldX /> : <Link2Icon />}
        </EmptyMedia>
        <EmptyContent>
          <EmptyTitle>
            {info.isError
              ? "Install link unavailable"
              : info.data
                ? `Install ${info.data.appName}`
                : "Loading..."}
          </EmptyTitle>
          {info.data && (
            <EmptyDescription>
              Choose a workspace you manage to add {info.data.appName} as a bot
              member.
            </EmptyDescription>
          )}
          {error && <EmptyDescription>{error.message}</EmptyDescription>}
          {info.data && info.data.workspaces.length === 0 && (
            <EmptyDescription>
              You must be a workspace admin to use this link.
            </EmptyDescription>
          )}
          {info.data && info.data.workspaces.length > 0 && (
            <div className="w-full space-y-3">
              <label
                className="block text-left text-sm font-medium"
                htmlFor="install-workspace"
              >
                Workspace
              </label>
              <Select
                value={workspaceSlug}
                onValueChange={(value) => value && setWorkspaceSlug(value)}
              >
                <SelectTrigger id="install-workspace" className="w-full">
                  <SelectValue placeholder="Choose a workspace" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {info.data.workspaces.map((workspace) => (
                      <SelectItem key={workspace.id} value={workspace.slug}>
                        {workspace.name}
                        {workspace.alreadyInstalled ? " (already installed)" : ""}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <Button
                className="w-full"
                disabled={install.isPending || !workspaceSlug}
                onClick={() => {
                  const selected = info.data?.workspaces.find(
                    (workspace) => workspace.slug === workspaceSlug
                  )
                  if (selected?.alreadyInstalled) {
                    router.replace(`/client/${selected.slug}`)
                  } else {
                    install.mutate({ appId, workspaceSlug })
                  }
                }}
              >
                {info.data.workspaces.find(
                  (workspace) => workspace.slug === workspaceSlug
                )?.alreadyInstalled
                  ? "Open workspace"
                  : "Install app"}
              </Button>
            </div>
          )}
        </EmptyContent>
      </Empty>
    </div>
  )
}
