"use client"

import { trpc } from "@/lib/trpc"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Switch } from "@workspace/ui/components/switch"
import { Textarea } from "@workspace/ui/components/textarea"
import { SaveIcon } from "lucide-react"
import { use, useState } from "react"

export default function DeveloperAppSettingsPage({
  params,
}: {
  params: Promise<{ workspaceslug: string; appId: string }>
}) {
  const { workspaceslug, appId } = use(params)
  const app = trpc.developer.app.get.useQuery({
    workspaceSlug: workspaceslug,
    appId,
  })
  const [appHomeEnabled, setAppHomeEnabled] = useState<boolean | null>(null)
  const [isPublic, setIsPublic] = useState<boolean | null>(null)
  const [jsonEditorOpen, setJsonEditorOpen] = useState(false)
  const [jsonText, setJsonText] = useState<string | null>(null)
  const [configDraft, setConfigDraft] = useState<Record<
    string,
    unknown
  > | null>(null)
  const savedConfig = app.data?.configOptions
  const configOptions: Record<string, unknown> =
    configDraft ??
    (savedConfig &&
    typeof savedConfig === "object" &&
    !Array.isArray(savedConfig)
      ? (savedConfig as Record<string, unknown>)
      : {})
  const savedAppHome = configOptions.appHome
  const appHomeConfig: Record<string, unknown> =
    savedAppHome &&
    typeof savedAppHome === "object" &&
    !Array.isArray(savedAppHome)
      ? (savedAppHome as Record<string, unknown>)
      : {}
  const currentAppHomeEnabled = appHomeConfig.enabled === true
  const displayedAppHomeEnabled = appHomeEnabled ?? currentAppHomeEnabled
  const effectiveConfig = {
    ...configOptions,
    appHome: { ...appHomeConfig, enabled: displayedAppHomeEnabled },
  }
  const displayedJson = jsonText ?? JSON.stringify(effectiveConfig, null, 2)
  let parsedJson: Record<string, unknown> | null = null
  try {
    const parsed: unknown = JSON.parse(displayedJson)
    if (
      parsed !== null &&
      typeof parsed === "object" &&
      !Array.isArray(parsed)
    ) {
      parsedJson = parsed as Record<string, unknown>
    }
  } catch {
    // Invalid or incomplete JSON keeps Save disabled.
  }

  const updateApp = trpc.developer.app.update.useMutation({
    onSuccess: () => {
      setAppHomeEnabled(null)
      setIsPublic(null)
      setJsonText(null)
      setConfigDraft(null)
      app.refetch()
    },
  })

  return (
    <div>
      <h1 className="text-2xl font-semibold">Settings</h1>
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Public App</CardTitle>
          <CardDescription>
            Control whether this app is available publicly.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="font-medium">Make app public</p>
              <p className="text-sm text-muted-foreground">
                Public apps can be discovered and installed outside this workspace.
              </p>
            </div>
            <Switch
              aria-label="Make app public"
              checked={isPublic ?? app.data?.isPublic ?? false}
              onCheckedChange={setIsPublic}
            />
          </div>
        </CardContent>
        <CardFooter>
          <Button
            disabled={
              isPublic === null ||
              isPublic === (app.data?.isPublic ?? false) ||
              updateApp.isPending
            }
            onClick={() =>
              updateApp.mutate({
                workspaceSlug: workspaceslug,
                appId,
                isPublic: isPublic!,
              })
            }
          >
            <SaveIcon />
            Save
          </Button>
        </CardFooter>
      </Card>
      <Card className="mt-6">
        <CardHeader className="flex-row items-start justify-between">
          <div>
            <CardTitle>App Config</CardTitle>
            <CardDescription>Configure app behavior.</CardDescription>
          </div>
          <Button
            variant="outline"
            onClick={() => {
              if (!jsonEditorOpen) {
                setJsonText(JSON.stringify(effectiveConfig, null, 2))
              } else if (parsedJson) {
                const nextAppHome = parsedJson.appHome
                const nextEnabled =
                  nextAppHome &&
                  typeof nextAppHome === "object" &&
                  !Array.isArray(nextAppHome) &&
                  "enabled" in nextAppHome &&
                  typeof nextAppHome.enabled === "boolean"
                    ? nextAppHome.enabled
                    : false
                setConfigDraft(parsedJson)
                setAppHomeEnabled(nextEnabled)
                setJsonText(null)
              }
              setJsonEditorOpen(!jsonEditorOpen)
            }}
          >
            {jsonEditorOpen ? "Use visual editor" : "Edit JSON"}
          </Button>
        </CardHeader>
        <CardContent>
          {jsonEditorOpen ? (
            <Textarea
              aria-label="App config JSON"
              className="min-h-64 font-mono"
              spellCheck={false}
              value={displayedJson}
              onChange={(event) => setJsonText(event.target.value)}
            />
          ) : (
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-medium">App Home</p>
                <p className="text-sm text-muted-foreground">
                  Allow this app to provide a home screen.
                </p>
              </div>
              <Switch
                aria-label="Enable App Home"
                checked={displayedAppHomeEnabled}
                onCheckedChange={setAppHomeEnabled}
              />
            </div>
          )}
          {jsonEditorOpen && parsedJson === null && (
            <p className="mt-2 text-sm text-destructive">
              Enter a valid JSON object.
            </p>
          )}
        </CardContent>
        <CardFooter>
          <Button
            disabled={
              (jsonEditorOpen
                ? parsedJson === null
                : appHomeEnabled === null ||
                  appHomeEnabled === currentAppHomeEnabled) ||
              updateApp.isPending
            }
            onClick={() => {
              updateApp.mutate({
                workspaceSlug: workspaceslug,
                appId,
                configOptions: jsonEditorOpen ? parsedJson! : effectiveConfig,
              })
            }}
          >
            <SaveIcon />
            Save
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}
