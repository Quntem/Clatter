"use client"

import { trpc } from "@/lib/trpc"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Field, FieldTitle } from "@workspace/ui/components/field"
import { Input } from "@workspace/ui/components/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import { PlusIcon, RefreshCwIcon, Trash2Icon } from "lucide-react"
import { SecretCopyInput } from "@/components/client/SecretCopyInput"
import { use, useState } from "react"

type WebhookType =
  | "app.mention"
  | "app.mention.reply"
  | "app.directmessage"
  | "app.message.reply"
  | "app.installed"
  | "apphome.load"
  | "apphome.action"
  | "message.action"

export default function DeveloperAppWebhooksPage({
  params,
}: {
  params: Promise<{ workspaceslug: string; appId: string }>
}) {
  const { workspaceslug, appId } = use(params)
  const app = trpc.developer.app.get.useQuery({
    workspaceSlug: workspaceslug,
    appId,
  })
  const [url, setUrl] = useState("")
  const [type, setType] = useState<WebhookType>("app.mention")
  const createWebhook = trpc.developer.app.webhooks.create.useMutation({
    onSuccess: async () => {
      setUrl("")
      await app.refetch()
    },
  })
  const deleteWebhook = trpc.developer.app.webhooks.delete.useMutation({
    onSuccess: () => app.refetch(),
  })
  const rotateSecret = trpc.developer.app.webhooks.rotateSecret.useMutation({
    onSuccess: () => app.refetch(),
  })

  if (app.isLoading) return null
  if (!app.data) return <p>App not found in this workspace.</p>

  const webhooks = app.data.webhooks

  return (
    <div>
      <h1 className="text-2xl font-semibold">Webhooks</h1>
      <p className="mt-2 text-muted-foreground">
        Webhook endpoints configured for {app.data.name}.
      </p>
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Webhook Secret</CardTitle>
          <CardDescription>
            Sent in the <code>x-clatter-webhook-secret</code> header with each
            webhook request. Rotate it if it may have been exposed.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <SecretCopyInput value={app.data.webhookSecret} />
          <div>
            <Button
              variant="outline"
              disabled={rotateSecret.isPending}
              onClick={() =>
                rotateSecret.mutate({ workspaceSlug: workspaceslug, appId })
              }
            >
              <RefreshCwIcon /> Rotate Secret
            </Button>
          </div>
          {rotateSecret.error && (
            <p className="text-sm text-destructive">
              {rotateSecret.error.message}
            </p>
          )}
        </CardContent>
      </Card>
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Configured Webhooks</CardTitle>
          <CardDescription>
            {webhooks.length === 0
              ? "No webhooks have been configured for this app yet."
              : `${webhooks.length} webhook${webhooks.length === 1 ? "" : "s"} configured.`}
          </CardDescription>
        </CardHeader>
        {webhooks.length > 0 && (
          <CardContent className="flex flex-col gap-3">
            {webhooks.map((webhook, index) => {
              const fields = webhook as { url?: unknown; type?: unknown } | null
              const url = typeof fields?.url === "string" ? fields.url : null
              const type = typeof fields?.type === "string" ? fields.type : null
              return (
                <div
                  key={index}
                  className="flex items-center justify-between gap-4 rounded-md bg-muted p-4"
                >
                  <pre className="overflow-x-auto text-sm">
                    {JSON.stringify(webhook, null, 2)}
                  </pre>
                  {url && type && (
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label={`Remove webhook ${url}`}
                      disabled={deleteWebhook.isPending}
                      onClick={() =>
                        deleteWebhook.mutate({
                          workspaceSlug: workspaceslug,
                          appId,
                          url,
                          type: type as WebhookType,
                        })
                      }
                    >
                      <Trash2Icon />
                    </Button>
                  )}
                </div>
              )
            })}
          </CardContent>
        )}
      </Card>
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Add a Webhook</CardTitle>
          <CardDescription>
            Choose an event and the URL that should receive it.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Field>
            <FieldTitle>Event</FieldTitle>
            <Select
              value={type}
              onValueChange={(value) => setType(value as WebhookType)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="app.mention">App mentioned</SelectItem>
                <SelectItem value="app.mention.reply">
                  Reply to mention
                </SelectItem>
                <SelectItem value="app.directmessage">
                  Direct message
                </SelectItem>
                <SelectItem value="app.message.reply">Message reply</SelectItem>
                <SelectItem value="app.installed">App installed</SelectItem>
                <SelectItem value="apphome.load">App home loaded</SelectItem>
                <SelectItem value="apphome.action">App home action</SelectItem>
                <SelectItem value="message.action">
                  Message button action
                </SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldTitle>Webhook URL</FieldTitle>
            <Input
              type="url"
              placeholder="https://example.com/webhooks"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
            />
          </Field>
          {createWebhook.error && (
            <p className="text-sm text-destructive">
              {createWebhook.error.message}
            </p>
          )}
          {deleteWebhook.error && (
            <p className="text-sm text-destructive">
              {deleteWebhook.error.message}
            </p>
          )}
          <div>
            <Button
              disabled={!url.trim() || createWebhook.isPending}
              onClick={() =>
                createWebhook.mutate({
                  workspaceSlug: workspaceslug,
                  appId,
                  type,
                  url: url.trim(),
                })
              }
            >
              <PlusIcon /> Add Webhook
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
