"use client"

import { CopyInput } from "@/components/client/CopyInput"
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"
import { TrashIcon, XIcon } from "lucide-react"
import Link from "next/link"
import { use, useEffect, useState } from "react"

type PendingRemoval = { id: string; name: string } | null

export default function AppDistributePage({
  params,
}: {
  params: Promise<{ workspaceslug: string; appId: string }>
}) {
  const { workspaceslug, appId } = use(params)
  const input = { workspaceSlug: workspaceslug, appId }
  const app = trpc.developer.app.get.useQuery(input)
  const [origin, setOrigin] = useState("")
  const [pendingRemoval, setPendingRemoval] = useState<PendingRemoval>(null)
  useEffect(() => setOrigin(window.location.origin), [])

  const removeInstallation = trpc.developer.app.removeInstallation.useMutation({
    onSuccess: () => {
      setPendingRemoval(null)
      app.refetch()
    },
  })

  const installations =
    app.data?.memberships.filter((membership) => !membership.deactivated) ?? []
  const appIsPublic = app.data?.isPublic === true
  const removalPending = removeInstallation.isPending

  const confirmRemoval = () => {
    if (pendingRemoval) {
      removeInstallation.mutate({
        ...input,
        targetWorkspaceId: pendingRemoval.id,
      })
    }
  }

  return (
    <div>
      <div className="flex w-full flex-row items-center">
        <h1 className="text-2xl font-semibold">Distribute</h1>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        Share install links for {app.data?.name ?? "this app"} and manage its
        workspace memberships.
      </p>
      {app.data && (
        <p className="mt-2 text-sm">
          App visibility: {appIsPublic ? "Public" : "Private"}.{" "}
          {!appIsPublic && (
            <Link
              className="underline underline-offset-4"
              href={`/developer/${workspaceslug}/${appId}/settings`}
            >
              Change in Settings
            </Link>
          )}
        </p>
      )}

      <div className="mt-6 flex items-center">
        <h2 className="text-lg font-medium">Install links</h2>
        <div className="flex-1" />
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Workspace admins can use this link to install the app in a workspace
        they manage.
      </p>
      <div className="mt-4 w-full overflow-hidden rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Link</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>
                <CopyInput value={`${origin}/app-install/${appId}`} />
              </TableCell>
            </TableRow>
            {!appIsPublic && (
              <TableRow>
                <TableCell>
                  Make the app public in Settings before admins can use this
                  link.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="mt-6 flex items-center">
        <h2 className="text-lg font-medium">Workspaces</h2>
        <div className="flex-1" />
        <span className="text-sm text-muted-foreground">
          {installations.length} installed
        </span>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Removing the app deactivates its bot membership in that workspace.
      </p>
      {(app.error || removeInstallation.error) && (
        <p className="mt-3 text-sm text-destructive">
          {app.error?.message ?? removeInstallation.error?.message}
        </p>
      )}
      <div className="mt-4 w-full overflow-hidden rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Workspace</TableHead>
              <TableHead>Slug</TableHead>
              <TableHead className="w-32" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {installations.map((membership) => (
              <TableRow key={membership.id}>
                <TableCell>{membership.workspace.name}</TableCell>
                <TableCell>{membership.workspace.slug}</TableCell>
                <TableCell className="p-0 text-right">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    disabled={removalPending}
                    onClick={() =>
                      setPendingRemoval({
                        id: membership.workspace.id,
                        name: membership.workspace.name,
                      })
                    }
                  >
                    <TrashIcon /> Remove
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {!app.isLoading && !installations.length && (
              <TableRow>
                <TableCell
                  colSpan={3}
                  className="py-8 text-center text-muted-foreground"
                >
                  This app is not installed in any workspaces.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog
        open={pendingRemoval !== null}
        onOpenChange={(open) => !open && setPendingRemoval(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {`Remove app from ${pendingRemoval?.name ?? "workspace"}?`}
            </DialogTitle>
            <DialogDescription>
              The bot membership will be deactivated. You can install it again
              later.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={removalPending}
              onClick={() => setPendingRemoval(null)}
            >
              <XIcon /> Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={removalPending}
              onClick={confirmRemoval}
            >
              <TrashIcon /> Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
