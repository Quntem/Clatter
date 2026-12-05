"use client"

import { trpc } from "@/lib/trpc"
import { Usable, use } from "react"

export default function DeveloperAppPage({
  params,
}: {
  params: Usable<{ workspaceslug: string; appId: string }>
}) {
  const { workspaceslug, appId } = use(params)
  const workspace = trpc.workspace.get.useQuery({ slug: workspaceslug })
  const app = workspace.data?.createdApps.find((item) => item.id === appId)

  if (workspace.isLoading) return null
  if (!app) return <p>App not found in this workspace.</p>

  return (
    <div>
      <h1 className="text-2xl font-semibold">{app.name}</h1>
      {app.description && (
        <p className="mt-2 text-muted-foreground">{app.description}</p>
      )}
    </div>
  )
}
