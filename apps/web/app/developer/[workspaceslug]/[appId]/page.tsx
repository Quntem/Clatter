"use client"

import { trpc } from "@/lib/trpc"
import { use, useEffect, useState } from "react"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Field, FieldTitle } from "@workspace/ui/components/field"
import { Input } from "@workspace/ui/components/input"
import { Button } from "@workspace/ui/components/button"
import { SaveIcon } from "lucide-react"
import { CopyInput } from "@/components/client/CopyInput"
import { SecretCopyInput } from "@/components/client/SecretCopyInput"
import { UserRoundPlusIcon } from "lucide-react"

export default function DeveloperAppPage({
  params,
}: {
  params: Promise<{ workspaceslug: string; appId: string }>
}) {
  const { workspaceslug, appId } = use(params)
  const workspace = trpc.workspace.get.useQuery({ slug: workspaceslug })
  const app = trpc.developer.app.get.useQuery({
    workspaceSlug: workspaceslug,
    appId,
  })
  const [name, setName] = useState<string | null>(null)
  const [icon, setIcon] = useState<string | null>(null)
  const [description, setDescription] = useState<string | null>(null)
  useEffect(() => {
    if (app.data && name == null && icon == null && description == null) {
      setName(app.data.name)
      setIcon(app.data.icon)
      setDescription(app.data.description)
    }
  }, [app])

  const updateApp = trpc.developer.app.update.useMutation({
    onSuccess: () => {
      app.refetch()
    },
  })
  const installApp = trpc.developer.app.install.useMutation({
    onSuccess: () => {
      app.refetch()
      workspace.refetch()
    },
  })

  const isInstalled = Boolean(
    workspace.data?.memberships.some(
      (membership) => membership.appId === appId && !membership.deactivated
    )
  )

  if (workspace.isLoading) return null
  if (!app) return <p>App not found in this workspace.</p>

  return (
    <div>
      <h1 className="text-2xl font-semibold">{app.data?.name}</h1>
      {app.data?.description && (
        <p className="mt-2 text-muted-foreground">{app.data?.description}</p>
      )}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Workspace Installation</CardTitle>
          <CardDescription>
            Add this app as a member of {workspace.data?.name}.
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <Button
            disabled={isInstalled || installApp.isPending}
            onClick={() =>
              installApp.mutate({ workspaceSlug: workspaceslug, appId })
            }
          >
            <UserRoundPlusIcon />
            {isInstalled ? "Installed in workspace" : "Install in workspace"}
          </Button>
          {app.data?.isPublic && (
            <Button
              variant="outline"
              onClick={() =>
                (window.location.href = `/developer/${workspaceslug}/${appId}/distribute`)
              }
            >
              Install link
            </Button>
          )}
        </CardFooter>
      </Card>
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>App Info</CardTitle>
          <CardDescription>Information about this app</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-row gap-4">
            <Field>
              <FieldTitle>App Name</FieldTitle>
              <Input
                value={name ?? ""}
                onChange={(ev) => setName(ev.target.value)}
              />
            </Field>
            <Field>
              <FieldTitle>App Icon</FieldTitle>
              <Input
                value={icon ?? ""}
                onChange={(ev) => setIcon(ev.target.value)}
              />
            </Field>
          </div>
          <Field>
            <FieldTitle>App Description</FieldTitle>
            <Input
              value={description ?? ""}
              onChange={(ev) => setDescription(ev.target.value)}
            />
          </Field>
        </CardContent>
        <CardFooter>
          <Button
            disabled={
              name == null ||
              (name == app.data?.name &&
                icon == app.data?.icon &&
                description == app.data?.description)
            }
            onClick={() => {
              updateApp.mutateAsync({
                workspaceSlug: workspaceslug,
                appId,
                description,
                name,
                icon,
              })
            }}
          >
            <SaveIcon />
            Save
          </Button>
        </CardFooter>
      </Card>
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Developer Info</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-row gap-4">
            <Field>
              <FieldTitle>App ID</FieldTitle>
              <CopyInput value={app.data?.id} />
            </Field>
            <Field>
              <FieldTitle>App Secret</FieldTitle>
              <SecretCopyInput value={app.data?.appSecret} />
            </Field>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
